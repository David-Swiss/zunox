#!/usr/bin/env python3
"""Fine-tune a multilingual instruct model for ZUNOX Nano V2 with 4-bit QLoRA."""
from __future__ import annotations

import argparse
from pathlib import Path

from datasets import load_dataset
from unsloth import FastLanguageModel
from trl import SFTConfig, SFTTrainer


def parse_args():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--dataset", type=Path, required=True)
    parser.add_argument("--model", default="Qwen/Qwen3-8B")
    parser.add_argument("--output", type=Path, default=Path("outputs/zunox-nano-v2"))
    parser.add_argument("--max-seq-length", type=int, default=1024)
    parser.add_argument("--max-steps", type=int, default=100)
    parser.add_argument("--learning-rate", type=float, default=2e-4)
    parser.add_argument("--export-gguf", action="store_true")
    return parser.parse_args()


def main():
    args = parse_args()
    if not args.dataset.is_file():
        raise SystemExit(f"Datensatz nicht gefunden: {args.dataset}")
    if args.max_seq_length < 256 or args.max_seq_length > 8192:
        raise SystemExit("--max-seq-length muss zwischen 256 und 8192 liegen.")
    if args.max_steps < 1:
        raise SystemExit("--max-steps muss mindestens 1 sein.")

    dataset = load_dataset("json", data_files=str(args.dataset), split="train")
    if len(dataset) == 0:
        raise SystemExit("Der Datensatz ist leer.")

    model, tokenizer = FastLanguageModel.from_pretrained(
        model_name=args.model,
        max_seq_length=args.max_seq_length,
        dtype=None,
        load_in_4bit=True,
    )
    model = FastLanguageModel.get_peft_model(
        model,
        r=16,
        target_modules=["q_proj", "k_proj", "v_proj", "o_proj", "gate_proj", "up_proj", "down_proj"],
        lora_alpha=16,
        lora_dropout=0,
        bias="none",
        use_gradient_checkpointing="unsloth",
        random_state=3407,
        use_rslora=False,
        loftq_config=None,
    )

    def render_row(example):
        if isinstance(example.get("messages"), list):
            messages = example["messages"]
            try:
                rendered = tokenizer.apply_chat_template(
                    messages,
                    tokenize=False,
                    add_generation_prompt=False,
                    enable_thinking=False,
                )
            except TypeError:
                rendered = tokenizer.apply_chat_template(
                    messages,
                    tokenize=False,
                    add_generation_prompt=False,
                )
            return {"text": rendered}
        text = example.get("text")
        return {"text": text if isinstance(text, str) else ""}

    dataset = dataset.map(render_row)
    dataset = dataset.filter(lambda row: isinstance(row.get("text"), str) and len(row["text"].strip()) >= 20)
    dataset = dataset.remove_columns([name for name in dataset.column_names if name != "text"])
    if len(dataset) == 0:
        raise SystemExit("Nach der Datenprüfung sind keine Trainingsbeispiele übrig.")

    training_args = SFTConfig(
        output_dir=str(args.output),
        dataset_text_field="text",
        max_seq_length=args.max_seq_length,
        per_device_train_batch_size=1,
        gradient_accumulation_steps=8,
        warmup_steps=5,
        max_steps=args.max_steps,
        learning_rate=args.learning_rate,
        logging_steps=5,
        optim="adamw_8bit",
        weight_decay=0.01,
        lr_scheduler_type="linear",
        seed=3407,
        save_strategy="steps",
        save_steps=max(25, min(100, args.max_steps)),
        report_to="none",
        packing=False,
        gradient_checkpointing=False,
    )
    trainer = SFTTrainer(
        model=model,
        tokenizer=tokenizer,
        train_dataset=dataset,
        args=training_args,
    )
    trainer.train()

    args.output.mkdir(parents=True, exist_ok=True)
    model.save_pretrained(str(args.output))
    tokenizer.save_pretrained(str(args.output))
    print(f"LoRA-Adapter und Tokenizer gespeichert unter: {args.output}")

    if args.export_gguf:
        gguf_dir = args.output / "gguf-q4_k_m"
        model.save_pretrained_gguf(
            str(gguf_dir),
            tokenizer,
            quantization_method="q4_k_m",
        )
        print(f"GGUF-Export gespeichert unter: {gguf_dir}")


if __name__ == "__main__":
    main()
