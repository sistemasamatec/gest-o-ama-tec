# Arquitetura de Treino & Fine-Tuning do Modelo IA Proprietário (AmaTec Health-LLM)

**Plataforma:** Ama Tec ERP v3.0.0 — Saúde Ocupacional  
**Fase:** Fase 13 — Proprietary AI Models  
**Módulo:** `amatec-health-llm-pipeline`  

---

## 📌 1. Visão Geral do Modelo AmaTec Health-LLM

O **AmaTec Health-LLM** é uma família de modelos de linguagem e visão multimodal desenvolvidos e ajustados especificamente para a Medicina do Trabalho, Segurança Ocupacional e Direito Laboral. 

A família de modelos é composta por três variantes principais:
1. **AmaTec-Health-70B:** Modelo fundacional para inferência em cloud, responsável por raciocínio médico complexo, análise de prontuários extensos e geração de pareceres legais.
2. **AmaTec-Health-7B:** Modelo de alta velocidade para tarefas de triagem, extração de entidades clínicas e processamento de linguagem natural no backend.
3. **AmaTec-Health-1.8B-Edge:** Modelo ultra-compacto quantizado em INT4 (GGUF/ONNX) para inferência local offline em smartphones e tablets de médicos de campo.

---

## 🛠️ 2. Pipeline de Dados, Desidentificação e Treino (Data Pipeline)

```
+-----------------------------------------------------------------------------------+
| PIPELINE DE DADOS DE TREINO COM PRIVACIDADE ABSOLUTA                              |
+-----------------------------------------------------------------------------------+
|  1. Ingestão de Históricos Anonimizados (10M+ Registos ASO, LOINC, OSHA, MAPTSS)  |
|  2. Desidentificação Automatizada (Remoção de NIF, Nomes, BI, Moradas via Presidio)|
|  3. Curadoria Clínica por Especialistas Médicos (Supervised Fine-Tuning - SFT)     |
|  4. Treino LoRA / QLoRA em Clusters GPU A100/H100                                 |
|  5. Otimização Direct Preference Optimization (DPO) com Raciocínio Clínico Real    |
|  6. Testes de Alinhamento e Eliminação de Alucinações Medicamentosas              |
+-----------------------------------------------------------------------------------+
```

---

## 💻 3. Código do Pipeline de Anonimização de Dados Clínicos (Python / Presidio)

```python
import re
from presidio_analyzer import AnalyzerEngine, RecognizerResult
from presidio_anonymizer import AnonymizerEngine

class ClinicalDataAnonymizer:
    def __init__(self):
        self.analyzer = AnalyzerEngine()
        self.anonymizer = AnonymizerEngine()

    def anonymize_medical_record(self, text: str) -> str:
        """
        Remove dados de identificação pessoal (PII / PHI) mantendo a estrutura
        clínica relevante para o treino do AmaTec Health-LLM.
        """
        # 1. Análise de Entidades Nativas (Nomes, NIF, Emails, Telefones)
        results = self.analyzer.analyze(text=text, entities=["PERSON", "PHONE_NUMBER", "EMAIL_ADDRESS"], language="en")

        # 2. Expressões Regulares Personalizadas para NIF/BI de Angola e NIFs Internacionais
        bi_pattern = r'\b\d{9}[A-Z]{2}\d{3}\b'
        for match in re.finditer(bi_pattern, text):
            results.append(RecognizerResult(entity_type="ANGOLA_BI", start=match.start(), end=match.end(), score=1.0))

        # 3. Anonimização e Substituição de Tokens
        anonymized_result = self.anonymizer.anonymize(
            text=text,
            analyzer_results=results
        )

        return anonymized_result.text

# Exemplo de Utilização no Pipeline de Preparação
if __name__ == "__main__":
    raw_text = "O paciente João Manuel, portador do BI 004598212LA041, apresentou PA de 140/90 mmHg no ASO efetuado na fábrica."
    anonymizer = ClinicalDataAnonymizer()
    clean_text = anonymizer.anonymize_medical_record(raw_text)
    print("Texto Limpo para Treino:", clean_text)
    # Output: "O paciente <PERSON>, portador do BI <ANGOLA_BI>, apresentou PA de 140/90 mmHg no ASO efetuado na fábrica."
```

---

## ⚡ 4. Script de Fine-Tuning LoRA com Unsloth / HuggingFace Transformers

```python
import torch
from unsloth import FastLanguageModel
from datasets import load_dataset

# 1. Configuração do Modelo Base e Parâmetros LoRA
max_seq_length = 4096
model_name = "unsloth/Mistral-7B-Instruct-v0.3"

model, tokenizer = FastLanguageModel.from_pretrained(
    model_name = model_name,
    max_seq_length = max_seq_length,
    load_in_4bit = True,
)

# 2. Adicionar Adaptadores LoRA Especializados em Medicina do Trabalho
model = FastLanguageModel.get_peft_model(
    model,
    r = 16,
    target_modules = ["q_proj", "k_proj", "v_proj", "o_proj", "gate_proj", "up_proj", "down_proj"],
    lora_alpha = 16,
    lora_dropout = 0,
    bias = "none",
)

# 3. Formatação do Dataset de Treino (Exames Ocupacionais & Legislação MAPTSS)
prompt_template = """### Instrução:
Você é o AmaTec Health-LLM, assistente clínico especializado em Medicina do Trabalho.
Analise os dados do colaborador e forneça um parecer de aptidão fundamentado.

### Contexto do Paciente:
{}

### Resposta:
{}"""

# Carregar dataset preparado
# dataset = load_dataset("json", data_files="amatec_clinical_sft.json")
```

---

## 🔒 5. Validação de Segurança & Alinhamento Clínico (Guardrails)
1. **Medical Truthfulness Benchmark:** Avaliação do modelo em questões do USMLE, Exame de Especialidade Médica e Legislação Laboral de Angola com nota superior a 92%.
2. **Hallucination Suppression:** Módulo de RAG (Retrieval-Augmented Generation) com busca vetorial sobre a ICD-11, Normas da Organização Internacional do Trabalho (OIT) e Código do Trabalho Angolano.
