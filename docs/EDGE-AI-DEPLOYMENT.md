# Implantação de IA no Dispositivo & Inferência Offline (Edge AI Deployment)

**Plataforma:** Ama Tec ERP v3.0.0 — Saúde Ocupacional  
**Fase:** Fase 13 — Edge Intelligence  
**Módulo:** `edge-ai-runtime`  

---

## 📌 1. Visão Geral
Em operações de campo na indústria mineira, exploração petrolífera *offshore*, zonas rurais e estaleiros de construção, a conetividade à Internet é frequentemente instável ou inexistente. O **AmaTec Edge AI Runtime** permite a execução de modelos compactos de linguagem e visão computacional (AmaTec-Health-1.8B e MobileNet-PPE) diretamente no processador (*NPU / GPU Local*) de smartphones, tablets e postos clínicos móveis.

---

## 🛠️ 2. Arquitetura do Motor Edge AI (Offline First)

```
+-----------------------------------------------------------------------------------+
| ARQUITETURA DE EXECUÇÃO DE IA SEM INTERNET (EDGE AI ENGINE)                       |
+-----------------------------------------------------------------------------------+
|  [ Aplicação Móvel iOS / Android ]                                                |
|                                     │                                             |
|             ┌───────────────────────┴───────────────────────┐                     |
|             ▼                                               ▼                     |
|  [ Online: Cloud API (70B) ]                     [ Offline: Edge Engine (1.8B) ]  |
|  - Latência < 1.2s                                - Modelo Quantizado GGUF Q4_K_M |
|  - Raciocínio Clínico Avançado                    - Inferência Local via llama.cpp|
|                                                   - NULIDADE DE CUSTOS DE REDE    |
|                                     │                                             |
|                                     ▼                                             |
|                  [ Fila de Sincronização Assíncrona ]                             |
|                  - Upload diferido quando recuperar conetividade 4G/5G/Starlink    |
+-----------------------------------------------------------------------------------+
```

---

## 💻 3. Código do Executor Local ONNX / WebAssembly para Navegador e Mobile (TypeScript)

```typescript
import { InferenceSession, Tensor } from 'onnxruntime-web';

export class EdgePpeDetector {
  private session: InferenceSession | null = null;

  async initializeModel(modelUrl: string): Promise<void> {
    try {
      // Carregar o modelo quantizado ONNX na memória local do dispositivo
      this.session = await InferenceSession.create(modelUrl, {
        executionProviders: ['webgl', 'wasm']
      });
      console.log("[Edge AI] Modelo de Deteção de EPI carregado com sucesso na NPU/GPU local.");
    } catch (error) {
      console.error("[Edge AI] Erro ao carregar modelo local:", error);
    }
  }

  async detectPpeLocal(imageTensor: Tensor): Promise<{ helmetDetected: boolean; glassesDetected: boolean }> {
    if (!this.session) {
      throw new Error("[Edge AI] Modelo não inicializado.");
    }

    // Execução da inferência 100% offline no dispositivo
    const feeds: Record<string, Tensor> = { input: imageTensor };
    const results = await this.session.run(feeds);

    const outputData = results.output.data as Float32Array;

    return {
      helmetDetected: outputData[0] > 0.5,
      glassesDetected: outputData[1] > 0.5
    };
  }
}
```

---

## ⚡ 4. Otimização e Formatos do Modelo Edge

| Variante do Modelo | Tamanho de Ficheiro | Formato | Dispositivo Alvo | RAM Necessária |
| :--- | :---: | :---: | :---: | :---: |
| **AmaTec-Health-1.8B-GGUF** | 1.1 GB | GGUF Q4_K_M | iPhone 13+ / Android com NPU | 3.5 GB |
| **AmaTec-Vision-PPE-ONNX** | 45 MB | ONNX INT8 | Qualquer Smartphone Android / Tablet | 500 MB |
| **AmaTec-Symptom-MobileNet** | 18 MB | TensorFlow Lite | Coletores de dados industriais Rugged | 250 MB |
