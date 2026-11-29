# Cost Engineering Reference

## Contents

- Attribution Instruments
- Sweep Before Optimizing
- Rightsizing: A Two-Sided Tradeoff
- Kubernetes CPU Limits and Throttling
- Where Cloud Money Actually Goes
- LLM Cost
- A Budget Alert Is Not a Guardrail

## Attribution Instruments

| Instrument | Answers |
|---|---|
| Cost allocation tags on every resource, report grouped by them | Which team, service, environment |
| Per-call accounting in the code path — bytes, rows, tokens, tagged by tenant or job | Which customer, which workload |
| Container request-versus-actual CPU/memory | How much is reserved and never used |
| Egress and cross-zone metrics | The line item nobody looks at |

An untagged resource is unattributable, and untagged resources are the ones nobody owns and nobody deletes.

## Sweep Before Optimizing

Idle and forgotten resources routinely beat algorithmic waste, and cost nothing to fix.

```bash
aws ec2 describe-volumes --filters Name=status,Values=available     # unattached disks
aws ec2 describe-addresses --query 'Addresses[?!InstanceId]'        # idle elastic IPs
gcloud compute disks list --filter='-users:*'
kubectl get pvc -A -o json | jq -r '.items[]|select(.status.phase=="Bound")|.metadata.name'
```

Then check: old snapshots, non-production environments left running overnight, log retention set to "forever", and storage still in the hot tier years after anyone read it.

## Rightsizing: A Two-Sided Tradeoff

Rightsizing is not a one-way lever toward smaller. Over-provisioning is a silent, recurring cost that never pages anyone; under-provisioning is a latency risk that pages someone the first time traffic spikes. Name which side of the trade a change makes before recommending it. This skill owns the **rightsizing analysis and recommendations**; hand off applying manifest, HPA/VPA, or Terraform changes to `cloud-devops`.

| Symptom | Likely cause | Recommended action |
|---|---|---|
| Bill high, CPU/memory graphs flat and low all month | Over-provisioned for a peak that never came (or came once) | Resize to p99 of actual usage plus headroom, not to the largest peak ever observed; autoscale for the rare peak instead of reserving for it |
| Request-vs-actual CPU ratio far below 1 across the fleet, no incidents | Over-provisioning, invisible until someone asks why the bill grew with no traffic growth | Run the sweep in "Where Cloud Money Actually Goes" below; this is the most common finding |
| p99 latency spikes at traffic peaks; CPU or memory pegged then | Under-provisioned; the box cannot serve the peak | Scale the resource before the next peak — a page after the fact is the cost of finding out this way |
| Container OOMKilled under normal load, not under an actual leak | Memory limit set below real working-set size | Raise the limit to the measured working set, not to "make the alert stop"; check for a genuine leak first (`performance-engineering`) |
| Autoscaler thrashes (scale up, scale down, repeat) | Target utilization set too close to the scaling trigger | Widen the band, or scale on a leading saturation signal instead of a lagging one |

Rightsizing from data, not guesses: `krr` (Robusta) reads Prometheus history and recommends requests and limits per container; the VPA recommender does the same in-cluster. Since Kubernetes 1.35, in-place pod resize is stable, so `cloud-devops` can apply resizes without restarting pods.

## Kubernetes CPU Limits and Throttling

A CPU limit is a CFS quota per 100ms period. A multi-threaded runtime (Node GC and libuv threads, the JVM, Go) burns the quota early in the period and then stalls for the rest of it, so p99 latency suffers while average CPU looks low. Measurements across workloads show CPU limits cost latency far more than they protect neighbors ([CPU-Limits kill Performance, arXiv 2510.10747](https://arxiv.org/abs/2510.10747)).

| Symptom | Likely cause | Recommended action |
|---|---|---|
| `nr_throttled` rising, p99 spiky, CPU graph at 30-50% | Limit below the burst a request needs | Remove the CPU limit and keep an honest request, or raise the limit to the measured burst |
| Many containers capped at tens of millicores | A `ResourceQuota` on `limits.cpu` forces every pod to declare a limit | Quota `requests.cpu` instead; requests already decide scheduling and fair share under contention |
| Startup or cron job takes minutes at a tiny limit | The boot burst (JIT, imports, migrations) is throttled | Let jobs burst; a job that finishes faster also holds its memory for less time |

Keep memory limits: memory is not compressible, and a limit is what stops a leak from taking down the node.

## Where Cloud Money Actually Goes

| Suspect | Check before rewriting code |
|---|---|
| Oversized instances | Request vs actual — most workloads are provisioned for a peak that never came |
| Egress and cross-zone traffic | Billed separately from compute, and invisible in a CPU graph |
| Storage tier | Hot storage for cold data is a pure transfer to the vendor |
| Chatty inter-service calls | Each hop may cross a zone boundary |
| Managed service tier | Often sized once, at launch, and never revisited |

## LLM Cost

| Lever | Effect |
|---|---|
| Shorten the **output** format | Output costs several times input per token — this is the biggest lever |
| Bound **reasoning** tokens | Reasoning models bill hidden thinking as output and can spend the whole `max_tokens` before the answer; set `reasoning_effort` or a thinking budget per call, and size `max_tokens` above it. Efficient-reasoning methods are surveyed in [Stop Overthinking, arXiv 2503.16419](https://arxiv.org/abs/2503.16419) |
| Batch the offline path | Provider batch APIs trade hours of latency for a large discount; embeddings and classification in a cron job rarely need an answer in seconds. Batch embedding inputs per request, too |
| Route by difficulty | Small model on the easy path with escalation beats one large model everywhere |
| Cache the stable prefix | Only pays off above the provider's minimum size **and** when calls repeat inside the TTL |
| Bound retries and fan-out | A retry storm multiplies spend silently |
| Cap tokens per request | The only thing that stops a runaway loop |
| Size images to the model's budget | Vision input is billed by area: Claude counts `ceil(w/28) x ceil(h/28)` patches and shrinks anything past its cap (long edge 1568 px on standard models), so pixels above the cap cost upload and encode time for no detail; skip unchanged frames before encoding |

Compare models and prompts by **cost per successful task**, not price per token: a cheaper model that needs retries or fails more can cost more per resolved task (Arize/Fireworks, 2,400 agent runs; vendor study, treat as indicative). When comparing latency, control for output length or normalize per output token (IETF Internet-Draft on LLM benchmarking terminology).

An expired cached prefix pays the write cost for no hit — caching a rarely repeated prompt costs more than not caching it.

## A Budget Alert Is Not a Guardrail

Billing is retroactive. The alert fires long after the runaway loop has been paid for. Enforce a hard stop the workload actually hits:

- A provider quota or spend limit
- A rate limit or concurrency cap
- A per-request token ceiling
- A hard timeout on the job
