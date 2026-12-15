# ZUNOX Nano V2 — QLoRA training

This directory adds a reproducible fine-tuning pipeline for a pretrained multilingual model. It is deliberately additive: it does **not** overwrite the existing Nano V2 Ordered model, Supabase backups, IndexedDB state, or the current chat service.

## Model choice

Default: `Qwen/Qwen3-8B` (Apache-2.0; multilingual instruction model). The model card describes 8.2B parameters and support for 100+ languages. See the official [model card](https://huggingface.co/Qwen/Qwen3-8B).

Training uses Unsloth + 4-bit QLoRA. QLoRA trains small adapter weights while keeping the quantized base weights frozen; it does not train a new 8B model from scratch. See the [Unsloth fine-tuning guide](https://unsloth.ai/docs/get-started/fine-tuning-llms-guide).

## What this pipeline does

1. Converts an exported Nano/Closed backup into a clean JSONL text dataset.
2. Skips model-weight arrays and local-storage metadata; it only extracts text and explicitly structured user/assistant conversations.
3. Filters common URL-encoded corruption and duplicate/empty entries.
4. Fine-tunes the pretrained model with QLoRA.
5. Saves a LoRA adapter and tokenizer locally. An optional GGUF export can be enabled after training.

No personal dataset is committed to this repository. Keep backups private and review source licences before training on collected material.

## Run on a free GPU notebook

A ready-to-run notebook is available: [Open ZUNOX Nano V2 in Google Colab](https://colab.research.google.com/github/David-Swiss/zunox/blob/main/nano-v2-training/colab-nano-v2-qlora.ipynb). It uploads your backup, converts it, starts QLoRA training and packages the output.

Free GPU availability, runtime duration and memory are controlled by the notebook provider and are not guaranteed. A free T4 may be enough for a carefully configured 8B QLoRA run, but memory limits can vary. If it runs out of memory, reduce sequence length/batch settings or use a smaller model.

### 1. Prepare data

Export the existing Nano V2/Closed training backup from the admin training page. Copy the backup file into this directory in your notebook session, then run:

```bash
python prepare_legacy_backup.py backup.json --output data/nano-v2.jsonl
```

The converter does not upload data anywhere. Inspect the JSONL before training. If the backup contains only raw prose and no structured conversations, the output remains plain-text examples; it does not invent question/answer pairs.

### 2. Install dependencies

In a fresh Linux GPU notebook:

```bash
python -m pip install -r requirements.txt
```

### 3. Fine-tune

```bash
python train.py \
  --dataset data/nano-v2.jsonl \
  --model Qwen/Qwen3-8B \
  --output outputs/zunox-nano-v2-qwen3-8b \
  --max-seq-length 1024 \
  --max-steps 100
```

The script uses 4-bit loading, LoRA rank 16, gradient checkpointing, micro-batch size 1 and gradient accumulation. These are conservative starting settings, not a promise that every free GPU session will fit.

### 4. Optional GGUF export

After training, add `--export-gguf` to export a Q4_K_M GGUF build. This step may take additional time and disk space.

## Important deployment boundary

The current `cloud-ai/server.js` runs a small custom Nano V2 Ordered network and the existing Render free service is not a GPU inference host. This training pipeline does **not** silently replace that model or claim the 8B model is already serving on ZUNOX.

The next deployment stage must deliberately choose a compatible inference host/runtime, upload the adapter or merged quantized model, add authenticated inference endpoints, and update the chat UI. Do not place Hugging Face tokens, Supabase service-role keys, or other secrets in GitHub Pages files.

## Dataset format

Each JSONL row may contain either:

- `{"text":"plain text training sample"}`
- `{"messages":[{"role":"user","content":"..."},{"role":"assistant","content":"..."}]}`

The training script renders structured messages with the selected model's chat template.
