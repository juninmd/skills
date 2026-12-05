# ML and CUDA environments

## Contents

- Match the wheel to the driver
- uv index and source configuration
- Verify before training
- 16 GB VRAM arithmetic
- Training does not fit like inference
- Levers that actually free memory
- CPU fallback

## Match the wheel to the driver

PyTorch publishes a separate build per accelerator, labelled with a local version such as
`2.11.0+cpu` or `+cu130`. The wheel bundles the CUDA runtime it needs; the machine needs a
new enough NVIDIA driver, not a system CUDA toolkit. `nvidia-smi` reports the maximum CUDA
runtime version the installed driver supports, which is the ceiling to respect.

```bash
nvidia-smi --query-gpu=name,driver_version,memory.total --format=csv
```

PyPI serves CPU-only wheels for Windows and macOS, and the default CUDA build for Linux.
A CUDA requirement therefore needs an explicit index; relying on the default install is
how a Linux host gets a usable build while a Windows host silently gets CPU.

## uv index and source configuration

Declare the accelerator index once, mark it `explicit = true` so it cannot serve unrelated
packages, and map each accelerator package to it by platform. `package-management` owns the
general uv mechanics; this block is the CUDA-specific shape.

```toml
[[tool.uv.index]]
name = "pytorch-cu130"
url = "https://download.pytorch.org/whl/cu130"
explicit = true

[tool.uv.sources]
torch = [{ index = "pytorch-cu130", marker = "sys_platform == 'linux' or sys_platform == 'win32'" }]
torchvision = [{ index = "pytorch-cu130", marker = "sys_platform == 'linux' or sys_platform == 'win32'" }]
torchaudio = [{ index = "pytorch-cu130", marker = "sys_platform == 'linux' or sys_platform == 'win32'" }]
```

Available accelerator indexes include `/cpu`, `/cu118`, `/cu126`, `/cu128`, `/cu130`, and
`/rocm7.2`; choose the tag the driver supports, not the newest tag that exists. Commit
`uv.lock`, because the index and marker combination is what makes the install reproducible.
Confirm the exact package version with `uv pip index versions torch` before pinning; do not
treat the numbers in this file as permanent.

## Verify before training

```bash
uv run python -c "import torch; print(torch.__version__, torch.cuda.is_available(), torch.cuda.get_device_name(0))"
```

The output must show a `+cu` version, `True`, and the expected GPU. If it shows `+cpu` or
`False`, stop: the source mapping, the platform marker, or the lockfile is wrong. Check
`uv pip list | grep torch` and `uv tree` before changing the training script.

## 16 GB VRAM arithmetic

Weights cost roughly parameters × bytes per parameter. The arithmetic is a first check,
not a guarantee; activations and the KV cache are added on top.

| Precision | Bytes per parameter | 7B weights | Fits 16 GB for inference? |
|---|---|---|---|
| fp32 | 4 | 28 GB | No |
| bf16 / fp16 | 2 | 14 GB | Too tight with activations and KV cache |
| int8 | 1 | 7 GB | Yes, with room for a modest batch |
| 4-bit | 0.5 | 3.5 GB | Yes; budget roughly 4-5 GB after overhead |

So a 7B model is about 14 GB in bf16 and about 4-5 GB in 4-bit. A 16 GB card can serve the
4-bit model and usually cannot serve the bf16 model at a useful context length without
offloading. For another size, multiply: a 13B model is about 26 GB in bf16 and about 6.5 GB
in 4-bit before overhead.

## Training does not fit like inference

Training adds gradients and optimizer state. Adam keeps two fp32 moments per parameter, so
budget roughly 8 extra bytes per parameter on top of weights and gradients.

| 7B full fine-tune | Weights | Gradients | Adam state | Total |
|---|---|---|---|---|
| fp32 | 28 GB | 28 GB | 56 GB | 112 GB |
| bf16 weights and grads, fp32 Adam | 14 GB | 14 GB | 56 GB | 84 GB |

Full fine-tuning of 7B does not fit in 16 GB. LoRA or QLoRA adapters do, because the base
weights stay frozen and only a small adapter is trained. State the arithmetic in the pull
request instead of guessing from a previous machine.

## Levers that actually free memory

| Lever | Effect | Cost |
|---|---|---|
| `torch.autocast("cuda", dtype=torch.bfloat16)` | Halves activation and weight traffic where supported | Numeric differences to test |
| Smaller batch plus gradient accumulation | Bounds peak activation memory | More steps, slower wall clock |
| Gradient checkpointing | Recomputes activations instead of storing them | About 20-30% more compute |
| `torch.inference_mode()` | Skips autograd bookkeeping for inference | Inference only |
| `del tensor` plus `torch.cuda.empty_cache()` between phases | Returns cached blocks to the driver | Fragmentation returns; not a per-step fix |
| `PYTORCH_CUDA_ALLOC_CONF=expandable_segments:True` | Reduces fragmentation from varying shapes | Allocator behavior to validate |
| Shorter context or paged KV cache | Cuts the KV cache, often the real limit | Quality or throughput trade-off |

Measure, do not guess:

```python
import torch

torch.cuda.reset_peak_memory_stats()
run_inference()
print(torch.cuda.max_memory_allocated() / 2**30, "GiB allocated")
print(torch.cuda.mem_get_info())
```

`max_memory_allocated` reports what PyTorch reserved for tensors; `mem_get_info` reports
free and total device memory, including other processes. Both are more useful than a
number copied from a blog post.

## CPU fallback

Keep a CPU path that the test suite can run: a tiny model, a fixed seed, and a fixture that
skips only when the test explicitly requires CUDA. A CI job that never runs the model at
all lets an import or shape error reach the GPU host. Mark the CUDA test with the registered
`gpu` marker and run it on a self-hosted runner when one exists.

For the tested Windows, RTX 4060 Ti 16 GB, Torch 2.10.0+cu130, BF16, and SDPA setup, use
`local-dubbing`; those machine-specific notes are maintained there and are not repeated here.

## Sources

- uv PyTorch integration - https://docs.astral.sh/uv/guides/integration/pytorch/ - accelerator indexes, `explicit = true`, platform sources, and the verification command.
- PyPI torch - https://pypi.org/project/torch/ - wheel platforms, Python requirement, and current version metadata.
