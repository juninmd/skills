# Ingress, certificates, and dynamic DNS

## Contents

- Traefik ingress
- cert-manager install
- ClusterIssuers
- HTTP-01
- DNS-01 with Cloudflare
- Rate limits and staging
- Staging to production
- Debug chain
- DDNS and the public-IP playbook
- Wrong -> right
- Sources

## Traefik ingress

Keep the packaged Traefik and customise it only with a `HelmChartConfig`; k3s rewrites the packaged manifest on every start. On chart v40 and later, `service.spec.type` is the only working key: `service.type` is silently ignored and the Service falls back to LoadBalancer. Apply [traefik-helmchartconfig.yaml](../templates/traefik-helmchartconfig.yaml), then confirm what owns 80/443 before adding another workload; ServiceLB's `svc-*` pods hold those host ports while Traefik is a LoadBalancer.

```bash
kubectl -n kube-system get service traefik
kubectl -n kube-system get pods -l app.kubernetes.io/name=traefik -o wide
```

An Ingress with the class and TLS secret that cert-manager fills:

```yaml
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: app
  annotations:
    cert-manager.io/cluster-issuer: letsencrypt-staging
spec:
  ingressClassName: traefik
  tls:
    - hosts: [app.example.com]
      secretName: app-example-com-tls
  rules:
    - host: app.example.com
      http:
        paths:
          - path: /
            pathType: Prefix
            backend:
              service:
                name: app
                port: {number: 80}
```

## cert-manager install

Pin the chart and install the CRDs; without `crds.enabled=true`, `ClusterIssuer` objects are rejected.

```bash
helm repo add jetstack https://charts.jetstack.io
helm repo update
helm install cert-manager jetstack/cert-manager \
  --namespace cert-manager \
  --create-namespace \
  --version v1.21.3 \
  --set crds.enabled=true
kubectl -n cert-manager rollout status deployment/cert-manager --timeout=180s
```

`v1.21.3` was current on 2026-10-23. When split-horizon DNS breaks the self-check, set the recursive nameserver arguments explicitly:

```bash
helm upgrade cert-manager jetstack/cert-manager --namespace cert-manager --reuse-values \
  --set 'extraArgs[0]=--dns01-recursive-nameservers-only' \
  --set 'extraArgs[1]=--dns01-recursive-nameservers=8.8.8.8:53,1.1.1.1:53'
```

## ClusterIssuers

Every issuer needs `server`, `privateKeySecretRef`, and `solvers`. `email` is optional: Let's Encrypt rejects reserved contact domains such as `example.com`, so either omit the field or set a mailbox you monitor. Apply staging first, then inspect:

```bash
kubectl apply -f templates/clusterissuer-staging-http01.yaml
kubectl describe clusterissuer letsencrypt-staging
```

Files: [clusterissuer-staging-http01.yaml](../templates/clusterissuer-staging-http01.yaml), [clusterissuer-staging-dns01-cloudflare.yaml](../templates/clusterissuer-staging-dns01-cloudflare.yaml), [clusterissuer-production-dns01-cloudflare.yaml](../templates/clusterissuer-production-dns01-cloudflare.yaml). A `ClusterIssuer` is cluster-scoped, but its token Secret is read from cert-manager's cluster resource namespace, default `cert-manager`; a Secret in `default` is invisible to it.

## HTTP-01

`http01.ingress.ingressClassName: traefik` exists since cert-manager 1.12; the annotation `acme.cert-manager.io/http01-ingress-ingressclassname` overrides it per Ingress. Use HTTP-01 only when the name resolves here, port 80 reaches Traefik from the internet, and no wildcard is needed.

Let's Encrypt validates only on port 80. It follows up to 10 redirects, only to ports 80 or 443, and fails when the ISP blocks inbound 80 regardless of cluster health. HTTP-01 cannot issue a wildcard.

## DNS-01 with Cloudflare

DNS-01 needs a provider API token, can issue wildcards, and works regardless of the server's public IP and without inbound port 80. That is the default for this VM. Create a token with `Zone - DNS - Edit` and `Zone - Zone - Read`, restricted to the single zone, then create the Secret from an environment variable:

```bash
kubectl create secret generic cloudflare-api-token-secret \
  --namespace cert-manager \
  --from-literal=api-token="$CLOUDFLARE_API_TOKEN"
```

The solver reads `apiTokenSecretRef: {name: cloudflare-api-token-secret, key: api-token}`. Prefer the narrowest zone over the docs' all-zones example. Another provider needs a webhook solver. For delegation, CNAME `_acme-challenge.example.com` to a zone with a narrower token and set `cnameStrategy: Follow`.

## Rate limits and staging

- 50 new certificates per registered domain per 7 days.
- 5 per exact identifier set per 7 days.
- Limits refill over time and cannot be reset; ARI renewals are exempt.

Staging has much higher limits and issues untrusted certificates. It proves DNS, ingress, solver, and Secret wiring without spending production quota. When a certificate is not `READY`, read the challenge before touching the Ingress.

## Staging to production

Create the production issuer first, change the issuer reference, and delete the staging Secret so a fresh certificate is issued:

```bash
kubectl annotate ingress app cert-manager.io/cluster-issuer=letsencrypt-production --overwrite
kubectl delete secret app-example-com-tls -n default
kubectl get certificate -A
kubectl describe certificate app-example-com-tls -n default
```

The Ingress annotation and `tls.secretName` are what create the Certificate.

## Debug chain

```bash
kubectl get certificate,certificaterequest,order,challenge -A
kubectl describe clusterissuer letsencrypt-production
kubectl describe challenge -A
kubectl -n cert-manager logs deploy/cert-manager --tail=80
```

Typical causes: wrong ingress class, port 80 blocked, split-horizon DNS hiding the challenge record, a token missing a zone permission, or a Secret in the wrong namespace.

## DDNS and the public-IP playbook

Use a 60-300 s TTL and update the A record from a systemd timer on the host or a Deployment. For Cloudflare, `cloudflare-ddns` is maintained; `ddclient` covers generic providers. Store the credential outside Git.

```bash
dig +short k3s.example.com
systemctl list-timers --all | grep -E 'cloudflare|ddns'
```

1. Detect: the timer updates the A record; alert if the record has not changed within two update intervals.
2. Verify from outside the VM: `dig +short k3s.example.com` returns the new address.
3. Use the name: `kubectl --kubeconfig "$HOME/.kube/config" get nodes` connects without editing a file.
4. HTTP-01 waits for propagation and port 80; DNS-01 issuance and renewal ignore the server address.
5. If `node-external-ip` is set, update it and restart k3s (`sudo systemctl restart k3s`); expect a short API outage. If unset, do nothing to the node.
6. Confirm endpoints exist and `curl -I https://app.example.com` returns the expected certificate.
7. In staging only, delete the certificate Secret to force a reissue; in production, wait for ARI.

## Wrong -> right

| Wrong | Right |
|---|---|
| Editing the packaged Traefik manifest | `HelmChartConfig` beside it |
| `service.type` on chart v40 and later | `service.spec.type` |
| HTTP-01 for a wildcard | DNS-01 |
| Production issuer on the first attempt | Staging until `READY True` |
| Token in command history | `--from-literal=api-token="$CLOUDFLARE_API_TOKEN"` |
| Token Secret in `default` | Secret in `cert-manager` |
| TTL 3600 after an IP change | TTL 60-300 plus a working timer |
| New IP in `tls-san` | DNS name in `tls-san` |

## Sources

- cert-manager Helm install - https://cert-manager.io/docs/installation/helm/ - chart repository, CRD flag, and pinned version.
- cert-manager ACME configuration - https://cert-manager.io/docs/configuration/acme/ - issuer fields and staging versus production servers.
- cert-manager HTTP-01 - https://cert-manager.io/docs/configuration/acme/http01/ - ingress class field and annotation override.
- cert-manager DNS-01 - https://cert-manager.io/docs/configuration/acme/dns01/ - solver shape, webhook option, and CNAME delegation.
- cert-manager Cloudflare - https://cert-manager.io/docs/configuration/acme/dns01/cloudflare/ - token permissions and secret reference.
- cert-manager ACME troubleshooting - https://cert-manager.io/docs/troubleshooting/acme/ - certificate, request, order, and challenge chain.
- Let's Encrypt rate limits - https://letsencrypt.org/docs/rate-limits/ - limits, refill, and ARI exemption.
- Let's Encrypt staging - https://letsencrypt.org/docs/staging-environment/ - untrusted certificates and higher limits.
- Let's Encrypt challenge types - https://letsencrypt.org/docs/challenge-types/ - port 80 behavior and wildcard capability.
- k3s networking services - https://docs.k3s.io/networking/networking-services - Traefik Service and ServiceLB port ownership.
- Cloudflare DDNS - https://github.com/favonia/cloudflare-ddns - timer and container deployment patterns.
- ddclient - https://github.com/ddclient/ddclient - generic provider update loop.
