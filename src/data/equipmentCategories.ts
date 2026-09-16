export interface EquipmentCategoryGroup {
  id: string;
  title: string;
  icon: string;
  macroCategory: "domestico" | "industrial";
  items: string[];
}

export interface MacroCategory {
  id: "domestico" | "industrial";
  title: string;
  icon: string;
  description: string;
  subcategories: string[];
}

export interface FeaturedEquipment {
  name: string;
  shortName: string;
  icon: string;
  badge: string;
  description: string;
  commonFaults: string[];
}

export const FEATURED_REPAIRED_EQUIPMENT: FeaturedEquipment[] = [
  {
    name: "Televisores & Smart TVs (LED, OLED, QLED)",
    shortName: "Televisores (TVs)",
    icon: "📺",
    badge: "Principal",
    description: "Reparação especializada de ecrãs sem imagem, barras de LED/Backlight, fontes de alimentação, placas T-CON e placas principais.",
    commonFaults: ["Sem imagem mas com som", "Não liga", "Leds piscando", "Linhas no ecrã", "Entradas HDMI avariadas"]
  },
  {
    name: "Máquinas de Lavar Roupa & Loiça",
    shortName: "Máquinas de Lavar (Roupa/Loiça)",
    icon: "🧺",
    badge: "Principal",
    description: "Assistência completa a máquinas de lavar domésticas e industriais: bombas de esgoto, placas, motores inverter, correias e vedantes.",
    commonFaults: ["Não centrifuga", "Não mete ou não deita água fora", "Faz muito ruído", "Código de erro no painel", "Não aquece a água"]
  },
  {
    name: "Air Fryer (Fritadeiras sem Óleo)",
    shortName: "Air Fryer",
    icon: "🍟",
    badge: "Principal",
    description: "Reparação de resistências, fusíveis térmicos, temporizadores mecânicos/digitais, ventiladores e sensores de temperatura.",
    commonFaults: ["Não aquece", "Desliga-se a meio do cozimento", "Painel digital não responde", "Ventoinha não roda"]
  },
  {
    name: "Máquinas de Café & Cafeteiras (Expresso e Industriais)",
    shortName: "Máquinas de Café",
    icon: "☕",
    badge: "Principal",
    description: "Descalcificação profissional, troca de bombas de pressão, caldeiras, vedantes de grupo, moinhos e placas eletrónicas.",
    commonFaults: ["Pouca pressão", "Fuga de água", "Café não sai quente", "Luzes de aviso acesas", "Não puxa água"]
  },
  {
    name: "Micro-ondas",
    shortName: "Micro-ondas",
    icon: "📻",
    badge: "Principal",
    description: "Diagnóstico e reparação de magnetrões, condensadores de alta tensão, díodos, fusíveis, placas de controlo e trincos de porta.",
    commonFaults: ["Trabalha mas não aquece", "Solta faíscas no interior", "Prato não gira", "Não liga nada", "Cheiro a queimado"]
  },
  {
    name: "Fornos Elétricos, Encastre e Industriais",
    shortName: "Fornos",
    icon: "🥧",
    badge: "Principal",
    description: "Substituição de resistências de aquecimento (superior/inferior/circular), termóstatos, seletor de funções e ventiladores de convecção.",
    commonFaults: ["Não atinge a temperatura", "Queima a comida de um lado só", "Disjuntor vai abaixo ao ligar", "Porta não fecha bem"]
  },
  {
    name: "Exaustores & Campânulas de Cozinha",
    shortName: "Exaustores",
    icon: "💨",
    badge: "Principal",
    description: "Manutenção de motores de extração, turbinas centrífugas, interruptores de velocidade, filtros e iluminação embutida.",
    commonFaults: ["Não tem força de sucção", "Faz barulho excessivo", "Motor bloqueado ou não arranca", "Lâmpadas não acendem"]
  },
  {
    name: "Frigoríficos, Arcas & Climatização",
    shortName: "Frigoríficos & AC",
    icon: "❄️",
    badge: "Alta Procura",
    description: "Carga de gás refrigerante, compressores, termóstatos, ventiladores No-Frost, desentupimento de drenos e placas inverter.",
    commonFaults: ["Parte de baixo não arrefece", "Gelo em excesso no evaporador", "Motor não arranca", "Pingar água no interior"]
  },
  {
    name: "Computadores, Portáteis & Impressoras",
    shortName: "Informática & Impressão",
    icon: "💻",
    badge: "Tecnologia",
    description: "Reparação de placas-mãe, dobradiças, ecrãs partidos, limpeza interna com pasta térmica, cabeças de impressão e rolos tracionadores.",
    commonFaults: ["Não dá vídeo", "Lentidão extrema e sobreaquecimento", "Papel encravado", "Teclado e bateria danificados"]
  }
];

export const MACRO_CATEGORIES: MacroCategory[] = [
  {
    id: "domestico",
    title: "Doméstico",
    icon: "🏠",
    description: "Eletrodomésticos, TVs, informática, pequenos aparelhos e conforto para a sua casa",
    subcategories: [
      "Televisores e Smart TVs",
      "Máquinas de Lavar Roupa e Loiça",
      "Air Fryers e Pequenos Eletrodomésticos",
      "Máquinas de Café e Micro-ondas",
      "Fornos e Exaustores",
      "Frigoríficos e Arcas",
      "Informática e Laptops"
    ]
  },
  {
    id: "industrial",
    title: "Industrial e Profissional",
    icon: "🏭",
    description: "Equipamentos de restauração, hotelaria, lavandarias, cozinhas profissionais e fábricas",
    subcategories: [
      "Cozinha Profissional e Fornos Industriais",
      "Lavandaria Industrial e Calandras",
      "Máquinas de Café Profissionais",
      "Exaustores Industriais e Extração",
      "Sistemas de Vapor e Lavadoras de Alta Pressão",
      "Bombas, Motores e Quadros Elétricos",
      "Energia Solar, Inversores e UPS"
    ]
  }
];

export const REPAIRED_EQUIPMENT_CATEGORIES: EquipmentCategoryGroup[] = [
  {
    id: "eletrodomesticos_domesticos",
    title: "Eletrodomésticos e Cozinha Doméstica",
    icon: "🏠",
    macroCategory: "domestico",
    items: [
      "Televisores LED / OLED / Smart TV",
      "Máquinas de lavar roupa",
      "Máquinas de lavar loiça",
      "Air Fryer (Fritadeiras sem óleo)",
      "Máquinas de café e cafeteiras",
      "Micro-ondas",
      "Fornos elétricos e fornos de encastre",
      "Exaustores e campânulas de cozinha",
      "Frigoríficos e geleiras",
      "Arcas congeladoras",
      "Fogões domésticos",
      "Ferros de engomar e caldeiras a vapor",
      "Aspiradores domésticos e robôs aspiradores",
      "Ventoinhas e climatizadores",
      "Torradeiras, batedeiras e liquidificadores",
      "Pequenos eletrodomésticos em geral"
    ]
  },
  {
    id: "eletronica_consumo",
    title: "Televisores, Áudio e Eletrónica",
    icon: "📺",
    macroCategory: "domestico",
    items: [
      "Televisores Smart TV (Samsung, LG, Sony, TCL, etc.)",
      "TVs LED, OLED, QLED e LCD",
      "Monitores de computador e gaming",
      "Sistemas de som e Soundbars",
      "Colunas amplificadas e mesas de som",
      "Amplificadores de potência",
      "Projetores de vídeo",
      "Decodificadores e recetores de sinal",
      "Equipamentos eletrónicos diversos"
    ]
  },
  {
    id: "cozinha_profissional",
    title: "Cozinha Profissional, Restaurantes e Hotéis",
    icon: "🍳",
    macroCategory: "industrial",
    items: [
      "Fornos profissionais e fornos de convecção",
      "Fogões industriais e queimadores",
      "Fritadeiras industriais elétricas e a gás",
      "Máquinas de café expresso profissionais para cafetarias e restaurantes",
      "Exaustores industriais e sistemas de extração de fumos",
      "Máquinas de lavar loiça industriais",
      "Chapas industriais e grelhadores",
      "Equipamentos para padarias e pastelarias",
      "Equipamentos para hotéis, cantinas e catering"
    ]
  },
  {
    id: "equipamentos_industriais",
    title: "Lavandaria e Equipamentos Industriais",
    icon: "🏭",
    macroCategory: "industrial",
    items: [
      "Máquinas de lavar roupa industriais de alta capacidade",
      "Secadores de roupa industriais",
      "Máquinas de lavar loiça industriais",
      "Ferros de engomar industriais e calandras",
      "Geradores e sistemas de vapor contínuo",
      "Aspiradores industriais de sólidos e líquidos",
      "Lavadoras de alta pressão / Lava-jato",
      "Bombas de água submersíveis e de superfície",
      "Motores elétricos e motobombas"
    ]
  },
  {
    id: "informatica_impressao",
    title: "Informática, Laptops e Impressão",
    icon: "💻",
    macroCategory: "domestico",
    items: [
      "Computadores desktop e torres",
      "Laptops / Notebooks (HP, Dell, Lenovo, Apple, Asus)",
      "Impressoras a jato de tinta e laser",
      "Impressoras térmicas de recibos e etiquetas",
      "Scanners profissionais",
      "Monitores",
      "UPS / No-breaks e estabilizadores de tensão",
      "Fontes de alimentação para PC",
      "Periféricos e redes locais"
    ]
  },
  {
    id: "energia_eletricidade",
    title: "Energia Solar, Inversores e Eletricidade",
    icon: "⚡",
    macroCategory: "industrial",
    items: [
      "Inversores solares e híbridos",
      "Baterias e sistemas de acumulação de energia",
      "UPS / No-breaks industriais",
      "Estabilizadores de tensão trifásicos e monofásicos",
      "Fontes de alimentação comutadas",
      "Quadros elétricos de comando e proteção",
      "Carregadores industriais de baterias"
    ]
  },
  {
    id: "seguranca_comunicacao",
    title: "CCTV, Segurança e Redes",
    icon: "📹",
    macroCategory: "industrial",
    items: [
      "Câmaras de vigilância CCTV (IP e Analógicas)",
      "Gravadores DVR / NVR",
      "Sistemas de alarme e sensores de intrusão",
      "Vídeo porteiros e intercomunicadores",
      "Controladores de acesso biométricos e cartões",
      "Switches de rede e routers empresariais"
    ]
  },
  {
    id: "equipamentos_comerciais",
    title: "Equipamentos Comerciais e POS",
    icon: "🧾",
    macroCategory: "industrial",
    items: [
      "Terminais POS e computadores de caixa",
      "Impressoras térmicas de talões",
      "Leitores de código de barras e QR Code",
      "Balanças comerciais eletrónicas",
      "Gavetas de dinheiro automáticas",
      "Terminais de pagamento e periféricos comerciais"
    ]
  },
  {
    id: "maquinas_fabrica",
    title: "Automação e Máquinas de Fábrica",
    icon: "🏗️",
    macroCategory: "industrial",
    items: [
      "Painéis de comando elétrico",
      "Inversores de frequência",
      "Controladores lógicos programáveis (PLC)",
      "Placas eletrónicas industriais",
      "Sensores industriais e atuadores",
      "Bombas e válvulas elétricas"
    ]
  }
];

// Flat list of all unique equipment items for datalists & auto-suggestions
export const ALL_REPAIRED_EQUIPMENT_ITEMS = Array.from(
  new Set(REPAIRED_EQUIPMENT_CATEGORIES.flatMap((c) => c.items))
).sort();
