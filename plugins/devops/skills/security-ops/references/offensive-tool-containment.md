# Offensive Tool Containment

Open when a repository, scanner, or agent toolkit contains or prints offensive commands (`nmap`, `sqlmap`, `hydra`, `kube-hunter`), and the question is whether it can hurt your own cluster, VM, or workstation, or how to run it safely.

The scanner is rarely the dangerous part. The danger is the command it prints, the dead code shipped next to it, and the credentials within its reach.

## Where the Damage Comes From

| Source | What goes wrong | Control |
|---|---|---|
| "Proof of concept" text built from scanned lines | A scanned file holds `http://example.com/$(...)` or `10.0.0.1; ...`; the scanner prints it unquoted and whoever pastes it runs the attacker's shell | Treat every generated command as attacker-controlled text; never execute it, not even a harmless-looking `curl` |
| Your own manifests as the target | An address in your Helm values becomes a port scan, brute force, or `kube-hunter` run against your nodes | No offensive tool on a host that can reach the cluster; guard hook below |
| Live keys inside the printed command | "Check this token" calls the vendor with the real key and leaves it in shell history and process arguments | Keep masking on; rotate the key, do not test it |
| Raw matched lines on a terminal | Escape sequences in a scanned file rewrite the screen or the clipboard | Read SARIF or JSON, never the raw console output of an untrusted target |
| Vendored attack modules | Shell tools for agents, `pickle.load`, disabled TLS verification, session cookies written to disk, victim data sent to third parties | Prove whether the entry point imports them; delete what is unused |
| Credentials in reach | The process can read cluster and cloud credential files, the SSH agent, and the pod's service account token | Contained run below |
| AI analysis of findings | Scanned text steers the model, or findings go to a remote endpoint | Local model only; model output is data and gets no tools |

## Triage Without Running It

Pin the revision first ([plugin-vetting.md](plugin-vetting.md)), then read:

```bash
rg -n 'subprocess|os\.system|pty\.|child_process|eval\(|exec\(|pickle\.load|verify\s*=|import_module' TOOLKIT
rg -n 'serviceaccount|docker\.sock|privileged|hostNetwork|hostPath|\.kube|\.aws|\.ssh' TOOLKIT
rg -n '(nmap|curl|hydra|sqlmap|ssh) .*(\{|%s|\$|["'"'"'] *\+)' TOOLKIT
rg -n '^(from|import) ' TOOLKIT/main.py
```

The patterns are a first pass, not proof of absence. Report three separate answers: what runs by default, what is present but unreachable from the entry point, and what a person or agent might paste. For each printed command, trace the interpolated value back to the scanned file; unquoted means command injection.

## Contained Run

Fetch the target and build the image first, then scan with no network. Mount only the tool and the target, both read-only. Never mount `$HOME`, cluster credentials, or the Docker socket.

```bash
docker container run --rm --network none --read-only --tmpfs /tmp \
  --cap-drop ALL --security-opt no-new-privileges --user 65534:65534 \
  --pids-limit 256 --memory 1g --cpus 1 \
  -v "$PWD/tool:/tool:ro" -v "$PWD/target:/scan:ro" -w /tool \
  scan-lab:1 python main.py /scan --format sarif > report.sarif
```

Before trusting it, run a probe in the same container: an outbound connection and a write to `/scan` must both fail. A tool that needs the network belongs in a disposable VM with no route to the cluster or the home network, not in a pod. A pod shares the node kernel, reaches cluster services by default, and mounts a service account token unless `automountServiceAccountToken: false` is set.

## Reading the Report

- Prefer a format without generated commands. If JSON carries them, drop the field before an agent reads it: `jq 'del(.findings[].poc)' report.json`.
- Keep unmasked output off: a report with live credentials is itself a secret, including CI artifacts.
- A finding is a claim about a line. Confirm it by reading the code, not by exploiting it.

## Guard Hook

[offensive-tool-guard.mjs](https://github.com/juninmd/skills/blob/master/.agents/hooks/offensive-tool-guard.mjs) is a Claude Code `PreToolUse` hook that denies shell calls starting scanners, exploit kits, password sprayers, cluster attack tools, and people OSINT tools. It is opt-in: read it, copy it and `shell-parse.mjs` from the same folder to a stable path, and add this to your Claude Code user settings:

```json
{ "hooks": { "PreToolUse": [
  { "matcher": "Bash|PowerShell", "hooks": [{ "type": "command", "command": "node", "args": ["/absolute/path/offensive-tool-guard.mjs"], "onFailure": "block" }] }
] } }
```

Without `onFailure: "block"` (Claude Code v2.1.295 or later) a wrong path or a timeout lets every call through ([hooks reference](https://code.claude.com/docs/en/hooks)). Prove the script itself denies:

```bash
echo '{"tool_name":"Bash","tool_input":{"command":"nmap scan.example.test"}}' | node /absolute/path/offensive-tool-guard.mjs; echo "exit $?"
```

Expect `exit 2`. It prevents accidents; it does not see inside a script file, a variable, an encoded command, or code passed to an interpreter, and it does not cover plain `curl` or `ssh` lines from a report. The contained run is the boundary.

## Was It Already Run?

Read-only checks on the VM, then the cluster:

```bash
command -v nmap masscan sqlmap hydra msfconsole kube-hunter peirates
kubectl get pods,jobs,cronjobs -A -o wide | rg -i 'hunter|peirates|kali|metasploit|nuclei|zap'
kubectl get clusterrolebindings -o json | jq -r '.items[] | select(.roleRef.name=="cluster-admin") | .metadata.name'
```

| Evidence | Action |
|---|---|
| A printed command was pasted on a machine with credentials | Treat it as code execution: isolate, preserve evidence, rotate what that user could read |
| Cluster attack tool ran inside a pod | Rotate that service account, review its RBAC and new workloads, keep the pod logs |
| Only a static scan ran, masked, no paste | No incident; move future runs to the contained setup |

## Stop

- Someone asks an agent to run a generated proof of concept, or the target has no written authorization.
- The tool needs host networking, privileged mode, cluster credentials, or the Docker socket to work.
- The only way to answer "is it dangerous?" is to run it with your credentials present.

## Checklist

- [ ] Default behavior, unreachable code, and pasted commands reported separately, with file and line.
- [ ] Every interpolated value in a printed command traced to its source.
- [ ] Scan ran with no network, no credentials, and read-only mounts; the probe failed as expected.
- [ ] Guard hook installed only with the user's approval and proven to exit 2.
