# Sistema de Design (Design System) — FUTURA ERP

Este documento estabelece as diretrizes visuais, componentes reutilizáveis, design tokens e regras de estilo adotados no redesign de alta densidade do **FUTURA ERP**. O foco é manter consistência técnica, legibilidade ótima para operação corporativa e máximo aproveitamento de tela.

---

## 1. Design Tokens (Variáveis Visuais)

### Cores (Colors)
Adotamos uma paleta neutra e sofisticada baseada em tons frios com saturação sutil (<5% HSB), evitando contrastes agressivos e eliminando gradientes de baixa fidelidade ("AI Slop").

* **Neutras Claras (Backgrounds & Superfícies):**
  - Fundo Geral Clássico: `bg-slate-50` (`#f8fafc`)
  - Painéis & Containers Primários: `bg-white` (`#ffffff`)
  - Sub-divisores & Bordas: `border-slate-200/50` (`#e2e8f0` com opacidade)
* **Neutras Escuras (Tipografia & Dark Mode):**
  - Texto Principal (Body): `text-slate-800` (`#1e293b`)
  - Texto Secundário: `text-slate-500` (`#64748b`)
  - Dark Mode Background Geral: `bg-slate-900` (`#0f172a`)
  - Dark Mode Painéis: `bg-slate-800` (`#1e293b`)
* **Cores de Destaque & Semânticas:**
  - Cor de Marca Principal (Brand): `text-brand-500` / `bg-brand-500` (`#0F9B8D` - Verde Azulado Corporativo)
  - Sucesso / Status Concluído: `text-emerald-600` (`#059669`)
  - Aviso / Status Pendente: `text-amber-500` (`#d97706`)
  - Perigo / Erro / Status Cancelado: `text-rose-600` (`#e11d48`)

### Tipografia (Typography Scale)
Utilizamos uma escala com rácio de **1.125 (Major Second)** ideal para densidade de dados em aplicações SaaS complexas, garantindo variação hierárquica sem desperdício de espaço vertical.

* **h1 (Títulos Principais de Módulo):** `text-2xl` (24px) | `font-black` (900) | `tracking-tight`
* **h2 (Títulos de Seção Principal):** `text-xl` (20px) | `font-bold` (700)
* **h3 (Títulos de Cards Grandes):** `text-base` (16px) | `font-bold` (700)
* **Body / Texto Geral:** `text-sm` (14px) | `font-normal` (400) | `line-height: 1.5`
* **Mini / Textos de Grelhas:** `text-xs` (12px) | `font-medium` (500)
* **Captions / Metadados / Sub-títulos:** `text-[10px]` | `font-black` (900) | `uppercase` | `tracking-wider`

### Spacing & Margins (Espaçamentos)
Todas as margens e paddings seguem regras de múltiplos de 4px para preservar o ritmo visual harmónico:

* **Padding Externo de Containers:** `p-6` (24px) ou `p-5` (20px)
* **Padding Interno de Cards:** `p-4` (16px)
* **Gap de Grid de Seções:** `gap-6` (24px)
* **Gutter entre Colunas de Linha:** `gap-4` (16px)
* **Linhas de Tabelas (Row Height):** `h-9` ou `py-2` (Limite rígido de **36px** de altura)
* **Padding de Inputs & Botões:** `px-3 py-1.5` (Botão horizontal = 2x o padding vertical)

### Sombras (Shadows)
* **Subtle Shadow (Cards & Tabelas):** `shadow-sm` (`0 1px 2px 0 rgba(0, 0, 0, 0.05)`)
* **Medium Shadow (Dropdowns & Popovers):** `shadow-md`
* **Strong Shadow (Modais):** `shadow-2xl` (`0 25px 50px -12px rgba(0, 0, 0, 0.25)`)

### Bordas e Arredondamento (Border Radius)
* **Pills, Badges e Tags de Status:** `rounded-full` (Formato pílula circular)
* **Inputs, Selects e Botões Comuns:** `rounded-xl` (12px) ou `rounded-lg` (8px)
* **Cards e Painéis:** `rounded-2xl` (16px)
* **Regra de Arredondamento Aninhado:**
  `Inner Radius = Outer Radius - Padding`
  (Ao aninhar componentes arredondados, a diferença matemática é mantida para garantir concrescência visual).

---

## 2. Breakpoints Responsivos

Ajustamos o comportamento reativo baseado nos seguintes limites (breakpoints do Tailwind):

* **Mobile (`sm`):** `640px` — Oculta menus laterais e converte tabelas em listas verticais roláveis.
* **Tablet (`md`):** `768px` — Exibe estatísticas simplificadas e ativa menus colapsados.
* **Desktop Médio (`lg`):** `1024px` — Sidebar passa para o formato compacto (68px).
* **Desktop Grande (`xl` - Target):** `1280px` a `1600px` — Aproveitamento total de tela de alta densidade de dados com menus estendidos (260px).

---

## 3. Padrão de Componentes Estruturais

### 1. DenseTable (Tabela de Alta Densidade)
* **Contrato Visual:** Grelha de leitura rápida com colunas alinhadas, zebra striping opcional (`even:bg-slate-50/50`) e sem quebras de linha em badges de status.
* **Código Base Exemplo:**
```tsx
<div className="overflow-x-auto rounded-xl border border-slate-200/50 dark:border-slate-700/50">
  <table className="w-full text-left border-collapse">
    <thead>
      <tr className="bg-slate-50 dark:bg-slate-900 border-b border-slate-200/50 dark:border-slate-700/50">
        <th className="px-4 py-2.5 text-[10px] font-black uppercase text-slate-400">Código</th>
        <th className="px-4 py-2.5 text-[10px] font-black uppercase text-slate-400">Cliente</th>
        <th className="px-4 py-2.5 text-[10px] font-black uppercase text-slate-400">Estado</th>
      </tr>
    </thead>
    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
      <tr className="hover:bg-slate-50/80 dark:hover:bg-slate-800/50 h-9 transition-colors">
        <td className="px-4 py-1.5 font-mono text-xs text-brand-500 font-bold">FR-0026</td>
        <td className="px-4 py-1.5 text-xs font-bold text-slate-800 dark:text-slate-100">Manuel Silva</td>
        <td className="px-4 py-1.5">
          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[9px] font-black uppercase bg-emerald-50 text-emerald-600">Concluído</span>
        </td>
      </tr>
    </tbody>
  </table>
</div>
```

### 2. Sidebar Lateral
* **Contrato Visual:** O menu lateral possui largura adaptável de `260px` (quando estendido) para `68px` (quando colapsado), com transição suave via CSS (`transition-all duration-300`). Ícones são centralizados no formato compacto.

### 3. Header Persistente (Sticky Header)
* **Contrato Visual:** Fixado no topo (`sticky top-0 z-40`), com fundo semi-translúcido desfocado (`backdrop-blur-md bg-white/95`) e indicadores LED circulares discretos de conectividade.
* **Esquema de LEDs de Conectividade:**
  - `bg-emerald-500 animate-pulse` (Conexão Online Ativa)
  - `bg-rose-500 animate-pulse` (Instabilidade ou Modo Local Síncrono de Contingência)
