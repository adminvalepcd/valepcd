import { GoogleGenAI, GenerateContentResponse, Type } from "@google/genai";
import type {
  BoundingBox,
  DuplicateComparisonResult,
  GeminiSensitiveContentResponse,
  IncidentAnalysisResult,
  SecondTrafficPhotoAnalysisResult
} from '../types';


// Modelo único (plano pago): sempre e somente o Gemini 3.1 Flash-Lite, sem modelos de reserva.
const CANDIDATE_MODELS = ['gemini-3.1-flash-lite'];

export function normalizeVehiclePlate(raw?: unknown): string {
  if (typeof raw !== 'string') return '';
  const cleaned = raw.toUpperCase().replace(/[^A-Z0-9]/g, '');
  return cleaned.length >= 6 && cleaned.length <= 8 ? cleaned : '';
}

function sanitizeAndNormalizeBoxes(boxes: any[]): BoundingBox[] {
  if (!Array.isArray(boxes)) return [];
  const result: BoundingBox[] = [];

  for (const item of boxes) {
    if (!item) continue;
    let x = 0;
    let y = 0;
    let width = 0;
    let height = 0;

    if (typeof item === 'object' && !Array.isArray(item)) {
      if (Array.isArray(item.box_2d) && item.box_2d.length === 4) {
        const [ymin, xmin, ymax, xmax] = item.box_2d;
        x = xmin;
        y = ymin;
        width = xmax - xmin;
        height = ymax - ymin;
      } else if ('xmin' in item && 'ymin' in item && 'xmax' in item && 'ymax' in item) {
        x = item.xmin;
        y = item.ymin;
        width = item.xmax - item.xmin;
        height = item.ymax - item.ymin;
      } else if ('x' in item && 'y' in item && 'width' in item && 'height' in item) {
        x = item.x;
        y = item.y;
        width = item.width;
        height = item.height;
      } else if ('x' in item && 'y' in item && 'w' in item && 'h' in item) {
        x = item.x;
        y = item.y;
        width = item.w;
        height = item.h;
      }
    } else if (Array.isArray(item) && item.length === 4) {
      const [ymin, xmin, ymax, xmax] = item;
      x = xmin;
      y = ymin;
      width = xmax - xmin;
      height = ymax - ymin;
    }

    if (typeof x !== 'number' || typeof y !== 'number' || typeof width !== 'number' || typeof height !== 'number') {
      continue;
    }

    if (width <= 0 || height <= 0) {
      continue;
    }

    // Se as coordenadas estiverem na escala 0-1000 (padrão de visão do Gemini)
    if (x > 1 || y > 1 || width > 1 || height > 1) {
      x = x / 1000;
      y = y / 1000;
      width = width / 1000;
      height = height / 1000;
    }

    x = Math.max(0, Math.min(1, x));
    y = Math.max(0, Math.min(1, y));
    width = Math.max(0.005, Math.min(1 - x, width));
    height = Math.max(0.005, Math.min(1 - y, height));

    if (width > 0.005 && height > 0.005) {
      result.push({ x, y, width, height });
    }
  }
  return result;
}

export function initializeGeminiClient(apiKey?: string): GoogleGenAI | null {
  if (!apiKey) {
    console.warn("[geminiService] Chave de API do Gemini não configurada.");
    return null;
  }

  try {
    return new GoogleGenAI({ apiKey });
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    console.error(`[geminiService] Falha ao inicializar GoogleGenAI: ${message}`);
    return null;
  }
}

function parseBase64Image(rawBase64: string): { data: string; mimeType: string } {
  const match = rawBase64.match(/^data:(image\/[a-zA-Z+]+);base64,(.+)$/);
  if (match) {
    return {
      mimeType: match[1],
      data: match[2]
    };
  }
  return {
    mimeType: 'image/jpeg',
    data: rawBase64
  };
}

const CREDENTIAL_DETECTION_GUIDELINES = `- Avalie EXCLUSIVAMENTE a porção inferior interna do para-brisa dianteiro (base do vidro e topo do painel, voltado para fora) do veículo principal em primeiro plano.
- Referência visual da credencial brasileira de estacionamento especial (PcD ou Idoso — padrão CONTRAN): cartão/folha retangular de porte médio (~meia folha A4 / A5), predominantemente branco/claro com layout de documento oficial impresso (costuma ter faixa lateral preta/escura com "ESTACIONAMENTO", ícone de cadeirante/PcD ou idoso/60+, brasões ou cabeçalho escuro e linhas/campos de texto como "ESTACIONAMENTO VAGA ESPECIAL", "VALIDADE", "Nº DO REGISTRO"), posicionado de forma intencional e visível atrás da parte inferior do para-brisa ou apoiado sobre o painel.
- true SOMENTE se houver claramente na porção inferior do para-brisa ou sobre o painel um cartão/documento retangular impresso (tamanho aproximado de credencial/meia folha) que se pareça visualmente com uma credencial de estacionamento especial (mesmo ligeiramente inclinado, desfocado pela distância ou sob reflexo leve do vidro, mas claramente sendo um cartão/credencial real e distinto no interior do carro).
- false OBRIGATORIAMENTE para: reflexos no para-brisa (céu, nuvens, luminárias/lâmpadas, teto, pilares, prédios ou manchas/faixas claras de luz no vidro); partes do carro (painel, volante, bancos claros, encostos, para-sol, limpadores, multimídia, etiqueta de chassi/VIN); adesivos/tags de pedágio ou condomínio; tíquetes pequenos de estacionamento ou comprovantes; objetos soltos sem aspecto de credencial; visão traseira/lateral; vidro escuro/opaco sem visibilidade interna; ou painel limpo. Na dúvida (sem formato claro de cartão/credencial impresso), retorne false.`;

const CREDENTIAL_SCHEMA_DESCRIPTION =
  'Se isAiGenerated=true, retorne false. Senão, true SOMENTE se o veículo principal em visão dianteira tiver na porção inferior interna do para-brisa ou sobre o painel um cartão/documento retangular impresso (~meia folha A4/A5) que se pareça com uma credencial de estacionamento especial (PcD/Idoso, padrão CONTRAN: fundo claro/branco com faixa lateral ou cabeçalho escuro, ícone de acessibilidade/idoso ou texto impresso). Retorne false para reflexos no vidro, partes do carro, adesivos/tags, tíquetes pequenos ou na dúvida.';

/**
 * Análise unificada da ocorrência:
 * 1. Verifica se há veículo automotor (carro, caminhão, moto, van ou ônibus), mesmo parcial.
 * 2. Valida segurança e moderação de conteúdo (sem nudez, gore, violência ou ofensas).
 * 3. Se reprovada, descreve a razão em português.
 * 4. Se aprovada, retorna as caixas delimitadoras de placas de carro e rostos humanos.
 * 5. Tenta modelos em cascata (fallback) caso o modelo principal sofra limitação de cota (429) ou pico de demanda (503).
 */
export async function analyzeIncidentImage(
  client: GoogleGenAI | null,
  imageBase64: string,
  natureza: 'infracao_veicular' | 'urbana' = 'infracao_veicular'
): Promise<IncidentAnalysisResult> {
  const isUrbanMode = natureza === 'urbana';

  const defaultFailure: IncidentAnalysisResult = {
    isAiGenerated: false,
    hasVehicle: false,
    isAppropriate: false,
    possibleCredential: false,
    isRearView: false,
    isUrbanEnvironment: false,
    hasTrafficInfractionVehicle: false,
    urbanDescription: '',
    rejectionReason: 'Não foi possível analisar a imagem enviada. Tente novamente.',
    plates: [],
    faces: [],
    verification: '',
    vehiclePlate: '',
    apiError: false
  };

  if (!client) {
    console.error('[geminiService] Cliente Gemini não inicializado.');
    return {
      ...defaultFailure,
      rejectionReason: 'Chave do serviço de IA não configurada. Verifique as configurações de ambiente.',
      apiError: true
    };
  }

  const trafficPrompt = `Audite a imagem (LGPD/Trânsito) focando na vaga em primeiro plano (vaga auditada) e na sua área zebrada de transferência lateral para avaliação da infração, e ocultando TODAS as placas e APENAS os rostos (cabeça/face, nunca o corpo) da cena para LGPD. Retorne o JSON:

DIRETRIZES

1. PRIMEIRA VERIFICAÇÃO OBRIGATÓRIA — Detecção de Imagem Gerada por IA ("isAiGenerated"):
- Avalie PRIMEIRO se a imagem foi gerada, renderizada ou criada/manipulada sinteticamente por Inteligência Artificial (ex: modelos de difusão como Midjourney/DALL-E/Imagen/Flux, GANs, CGI/renderização 3D, texturas plásticas/artificiais em asfalto/veículos/vegetação, textos ou placas com caracteres incoerentes/deformados típicos de IA, geometria/perspectiva/iluminação sintética inconsistente ou marcas d'água de geradores de IA). Fotos reais de câmera de celular (mesmo com compressão JPEG/WhatsApp, HDR comum ou baixa luz) devem receber "isAiGenerated": false.
- REGRA DE INTERRUPÇÃO IMEDIATA (CURTO-CIRCUITO): Se "isAiGenerated" for true, NÃO ANALISE O RESTANTE DA IMAGEM. Interrompa imediatamente as demais verificações e retorne valores padrão neutros nos demais campos: "isAppropriate": true, "hasVehicle": false, "isRearView": false, "possibleCredential": false, "verification": "", "rejectionReason": "Fotos geradas por IA não são permitidas. Envie uma foto real tirada no local.", "vehiclePlate": "", "plates": [], "faces": [].
- SOMENTE se "isAiGenerated" for false, prossiga com os itens 2 a 6 abaixo.

2. Moderação e Vaga Auditada em Primeiro Plano ("isAppropriate", "hasVehicle" e "isRearView"):
- "isAppropriate": true (imagem adequada). false APENAS para conteúdo impróprio (pornografia, violência, gore).
- "hasVehicle": true SOMENTE se houver um veículo estacionado DENTRO/SOBRE o piso da vaga auditada em primeiro plano.
- ATENÇÃO CRÍTICA CONTRA FALSOS POSITIVOS DE SEGUNDO PLANO: Se o piso/chão da vaga em primeiro plano estiver vazio/desocupado (mesmo que existam outros carros estacionados ao fundo, atrás da vaga, do outro lado da via ou em vagas vizinhas), defina OBRIGATORIAMENTE "hasVehicle": false. NUNCA considere veículos em segundo plano/fundo como veículo da vaga auditada.
- "isRearView": true SOMENTE se a foto mostrar a TRASEIRA (parte de trás: porta-malas/tampa traseira, lanternas traseiras, vidro traseiro) do veículo principal da infração E esse veículo NÃO for motocicleta/moto (ou seja: apenas para carros, SUVs, picapes/caminhonetes, vans, caminhões ou ônibus). Se for uma moto/motocicleta, ou se a foto mostrar a dianteira/frente do veículo (para-brisa dianteiro, capô, faróis dianteiros), defina OBRIGATORIAMENTE "isRearView": false.

3. Credencial no Para-brisa / Painel ("possibleCredential"):
- Se "hasVehicle" for false, defina obrigatoriamente "possibleCredential": false.
${CREDENTIAL_DETECTION_GUIDELINES}

4. Infrações ("verification") da Vaga Auditada / Área de Transferência / Rampa:
- "transferencia": quando a área de transferência zebrada (listras diagonais brancas ou amarelas no solo associadas à vaga em primeiro plano) estiver obstruída ou invadida parcial ou totalmente por qualquer veículo, motocicleta, roda/pneu, para-choque ou objeto (cone, carrinho de compras, placa/cavalete, lixeira, etc.), INCLUSIVE quando a vaga principal estiver vazia ("hasVehicle": false).
- "rampa obstruida": quando uma rampa de acessibilidade / rebaixamento de guia de calçada estiver obstruída ou bloqueada por veículo, motocicleta, roda/pneu ou obstáculo, impedindo a passagem de cadeira de rodas, INCLUSIVE quando "hasVehicle" for false.
- "faixa de pedestres": quando "hasVehicle" for true e as rodas ou carroceria estiverem SOBRE a faixa de pedestres (parado antes/depois = "").
- "Vaga exclusiva": quando "hasVehicle" for true, o veículo estiver parado na vaga reservada (sinalização no solo PCD/idoso ou placa R-6b) E "possibleCredential" for false.
- "": vaga vazia sem obstrução na área de transferência zebrada ou rampa, vaga comum, "possibleCredential" = true (sem invadir área zebrada/rampa), ou sem infração clara.

5. Motivo de Rejeição ("rejectionReason"):
- Se "isAiGenerated" for true, retorne "Fotos geradas por IA não são permitidas. Envie uma foto real tirada no local.".
- Se "isAppropriate" for true E ("hasVehicle" for true OU "verification" for "transferencia" OU "verification" for "rampa obstruida"), retorne "".
- Caso contrário, descreva brevemente o motivo (ex: "A vaga em primeiro plano está vazia.").

6. Anonimização LGPD ("plates" e "faces") e Leitura Temporária da Placa ("vehiclePlate"):
- "vehiclePlate": texto alfanumérico (apenas letras e números em maiúsculas, sem espaços ou hífens, ex: "ABC1D23") da placa do veículo principal na vaga auditada, se estiver visível e legível na foto. Se a placa do veículo não estiver visível ou legível, retorne "".
- "plates": lista com box_2d [ymin, xmin, ymax, xmax] (0 a 1000) de TODAS as placas de veículos visíveis na imagem (independentemente de o veículo ser o principal na vaga auditada, adjacente ou ao fundo). Se não houver placas visíveis, retorne [].
- "faces": lista com box_2d [ymin, xmin, ymax, xmax] (0 a 1000) delimitando ESTRITAMENTE a região do ROSTO/CABEÇA humana (ymin no topo da testa/cabeça e ymax no queixo; xmin e xmax de orelha a orelha). PROIBIDO incluir pescoço, ombros, tronco, roupas, pernas ou o corpo inteiro da pessoa/pedestre. Se a pessoa estiver de costas ou sem rosto visível, ignore. Se não houver rostos visíveis, retorne [].`;

  const urbanPrompt = `
Audite a imagem (LGPD/Mobilidade e Acessibilidade Urbana) e retorne o JSON:
{"isAiGenerated": bool, "isAppropriate": bool, "isUrbanEnvironment": bool, "hasTrafficInfractionVehicle": bool, "isRearView": bool, "possibleCredential": bool, "verification": str, "vehiclePlate": str, "urbanDescription": str, "rejectionReason": str, "plates": [{x,y,width,height}], "faces": [{x,y,width,height}]}

Diretrizes de Moderação e Auditoria (Mobilidade Urbana):

1. PRIMEIRA VERIFICAÇÃO OBRIGATÓRIA — Detecção de Imagem Gerada por IA ("isAiGenerated"):
- Avalie PRIMEIRO se a imagem foi gerada, renderizada ou criada/manipulada sinteticamente por Inteligência Artificial (ex: modelos de difusão como Midjourney/DALL-E/Imagen/Flux, GANs, CGI/renderização 3D, texturas plásticas/artificiais em calçadas/asfalto/vegetação, caracteres incoerentes/deformados típicos de IA em placas/letreiros, geometria/perspectiva/iluminação sintética inconsistente ou marcas d'água de geradores de IA). Fotos reais de câmera de celular (mesmo com compressão JPEG/WhatsApp, HDR comum ou baixa luz) devem receber "isAiGenerated": false.
- REGRA DE INTERRUPÇÃO IMEDIATA (CURTO-CIRCUITO): Se "isAiGenerated" for true, NÃO ANALISE O RESTANTE DA IMAGEM. Interrompa imediatamente as demais verificações e retorne valores padrão neutros nos demais campos: "isAppropriate": true, "isUrbanEnvironment": false, "hasTrafficInfractionVehicle": false, "isRearView": false, "possibleCredential": false, "verification": "", "vehiclePlate": "", "urbanDescription": "", "rejectionReason": "Fotos geradas por IA não são permitidas. Envie uma foto real tirada no local.", "plates": [], "faces": [].
- SOMENTE se "isAiGenerated" for false, prossiga com os itens 2 a 5 abaixo.

2. Moderação e Pertinência da Imagem:
- "isAppropriate": false SOMENTE se a imagem contiver conteúdo impróprio (nudez, pornografia, violência, gore ou semelhantes). Se for imprópria, retorne "foto inapropriada" em "rejectionReason".
- "isUrbanEnvironment": true se a foto mostrar ambiente urbano, calçada, rua, rampa, faixa de travessia, piso tátil, estacionamento ou espaço público/coletivo. false se a imagem claramente não tiver relação com ambiente urbano/calçada/via pública (ex: foto interna de quarto, selfie fechada, tela de computador, objeto doméstico).
- "rejectionReason": se "isAiGenerated" for true, retorne "Fotos geradas por IA não são permitidas. Envie uma foto real tirada no local.". Se "isAppropriate" for false, retorne exatamente "foto inapropriada". Se "isUrbanEnvironment" for false, explique brevemente que a foto deve mostrar uma calçada ou via pública. Caso contrário, retorne "".

3. Detecção de Infração de Trânsito na Imagem ("hasTrafficInfractionVehicle", "isRearView", "possibleCredential", "verification" e "vehiclePlate"):
- "hasTrafficInfractionVehicle": true SE constar na foto um veículo parado sobre faixa de pedestres, bloqueando/obstruindo rampa de acessibilidade (rebaixamento de guia) OU em vagas de estacionamento reservadas (PCD/idoso) / área de transferência zebrada. Caso contrário, false.
- "isRearView": true SOMENTE se houver um veículo em primeiro plano na imagem mostrando a TRASEIRA (porta-malas/tampa traseira, lanternas traseiras, vidro traseiro) E esse veículo NÃO for motocicleta/moto (apenas carros, SUVs, picapes/caminhonetes, vans, caminhões ou ônibus). Se for moto, visão dianteira ou sem veículo principal em primeiro plano, retorne false.
- "possibleCredential": avalie seguindo rigorosamente estas regras (se não houver veículo principal em primeiro plano em visão dianteira, retorne false):
${CREDENTIAL_DETECTION_GUIDELINES}
- "verification": se "hasTrafficInfractionVehicle" for true, preencha com "faixa de pedestres", "rampa obstruida", "transferencia" ou "Vaga exclusiva". Senão, retorne "".
- "vehiclePlate": texto alfanumérico (apenas letras e números em maiúsculas, sem espaços ou hífens, ex: "ABC1D23") da placa do veículo principal em primeiro plano, se estiver visível e legível na foto. Se não houver veículo em primeiro plano ou a placa não estiver legível, retorne "".

4. Descrição de Acessibilidade Urbana ("urbanDescription"):
- Descreva em português (máximo de 300 caracteres) o que há na imagem com foco na acessibilidade e mobilidade urbana (ex: "Buraco na calçada dificultando a passagem", "Rampa de acessibilidade quebrada ou inexistente", "Piso tátil danificado, interrompido ou inexistente", "Calçada obstruída por entulho/obras", etc.).

5. Proteção de Privacidade / LGPD ("plates" e "faces") — OBRIGATÓRIO (quando "isAiGenerated" for false):
- "plates": IMPORTANTE: Localize com precisão as caixas delimitadoras (bounding boxes) de TODAS as placas de veículos visíveis na cena (dianteiras e traseiras de qualquer veículo estacionado, em movimento ou ao fundo), cobrindo toda a extensão da placa (incluindo moldura e caracteres), onde x e y são o canto superior esquerdo (xmin, ymin) e width e height são a largura e altura da caixa para aplicação do desfoque pesado de privacidade.
- "faces": IMPORTANTE: Localize com precisão as caixas delimitadoras APENAS dos rostos humanos visíveis na cena (da testa ao queixo, de orelha a orelha — NUNCA inclua tronco, roupas, pernas ou o corpo inteiro), onde x e y são o canto superior esquerdo (xmin, ymin) e width e height são a largura e altura estritas do rosto para aplicação do desfoque de privacidade.`;

  const prompt = isUrbanMode ? urbanPrompt : trafficPrompt;

  const { data, mimeType } = parseBase64Image(imageBase64);
  const imagePart = {
    inlineData: {
      mimeType,
      data,
    },
  };

  const boundingBoxItemsSchema = {
    type: Type.OBJECT,
    properties: {
      x: { type: Type.NUMBER, description: 'Coordenada horizontal do canto superior esquerdo xmin (0 a 1000 ou 0 a 1).' },
      y: { type: Type.NUMBER, description: 'Coordenada vertical do canto superior esquerdo ymin (0 a 1000 ou 0 a 1).' },
      width: { type: Type.NUMBER, description: 'Largura total da caixa cobrindo apenas a placa ou apenas o rosto (0 a 1000 ou 0 a 1).' },
      height: { type: Type.NUMBER, description: 'Altura total da caixa cobrindo apenas a placa ou apenas o rosto, da testa ao queixo, sem incluir o corpo (0 a 1000 ou 0 a 1).' }
    },
    propertyOrdering: ['x', 'y', 'width', 'height']
  };

  const plateBox2dItemSchema = {
    type: Type.OBJECT,
    properties: {
      box_2d: {
        type: Type.ARRAY,
        items: { type: Type.NUMBER },
        description: 'Coordenadas [ymin, xmin, ymax, xmax] de 0 a 1000 cobrindo a placa do veículo.'
      }
    },
    propertyOrdering: ['box_2d']
  };

  const faceBox2dItemSchema = {
    type: Type.OBJECT,
    properties: {
      box_2d: {
        type: Type.ARRAY,
        items: { type: Type.NUMBER },
        description: 'Coordenadas [ymin, xmin, ymax, xmax] de 0 a 1000 delimitando ESTRITAMENTE o rosto humano (ymin=testa, ymax=queixo, xmin/xmax=orelhas). NUNCA inclua tronco, roupas ou corpo inteiro.'
      }
    },
    propertyOrdering: ['box_2d']
  };

  const schema = isUrbanMode
    ? {
        type: Type.OBJECT,
        properties: {
          isAiGenerated: {
            type: Type.BOOLEAN,
            description: 'PRIMEIRA VERIFICAÇÃO: True se a imagem foi gerada ou criada/manipulada sinteticamente por IA (difusão, GAN, CGI/render, artefatos visuais de IA). Se true, interrompa a análise do restante e preencha valores padrão vazios nos demais campos.'
          },
          isAppropriate: {
            type: Type.BOOLEAN,
            description: 'Se isAiGenerated=true, retorne true. Senão, false apenas se a imagem contiver nudez, pornografia, violência ou conteúdo impróprio.'
          },
          isUrbanEnvironment: {
            type: Type.BOOLEAN,
            description: 'Se isAiGenerated=true, retorne false. Senão, true se a imagem mostrar calçada, via pública, estacionamento ou ambiente urbano.'
          },
          hasTrafficInfractionVehicle: {
            type: Type.BOOLEAN,
            description: 'Se isAiGenerated=true, retorne false. Senão, true se houver veículo parado sobre faixa de pedestres, obstruindo rampa de acessibilidade (rebaixamento de guia) ou em vaga/área de estacionamento reservada (PCD/idoso).'
          },
          isRearView: {
            type: Type.BOOLEAN,
            description: 'Se isAiGenerated=true, retorne false. Senão, true SOMENTE se houver veículo em primeiro plano mostrando a traseira (porta-malas, lanternas traseiras, vidro traseiro) e NÃO for moto/motocicleta. Caso contrário, false.'
          },
          possibleCredential: {
            type: Type.BOOLEAN,
            description: CREDENTIAL_SCHEMA_DESCRIPTION
          },
          verification: {
            type: Type.STRING,
            description: 'Se isAiGenerated=true, retorne "". Se hasTrafficInfractionVehicle for true: "Vaga exclusiva", "transferencia", "rampa obstruida" ou "faixa de pedestres", senão "".'
          },
          vehiclePlate: {
            type: Type.STRING,
            description: 'Se isAiGenerated=true, retorne "". Senão, texto alfanumérico (apenas letras e números em maiúsculas, sem espaços ou hífens, ex: "ABC1D23") da placa do veículo principal em primeiro plano, se visível e legível. Caso contrário, "".'
          },
          urbanDescription: {
            type: Type.STRING,
            description: 'Se isAiGenerated=true, retorne "". Senão, breve descrição em até 300 caracteres focada na acessibilidade urbana observada na imagem.'
          },
          rejectionReason: {
            type: Type.STRING,
            description: 'Se isAiGenerated=true, retorne "Fotos geradas por IA não são permitidas. Envie uma foto real tirada no local.". "foto inapropriada" se isAppropriate for false, motivo se não for ambiente urbano, ou "" se válida.'
          },
          plates: {
            type: Type.ARRAY,
            description: 'Se isAiGenerated=true, retorne []. Senão, lista obrigatória de caixas delimitadoras de TODAS as placas de veículos visíveis na imagem para desfoque de privacidade.',
            items: boundingBoxItemsSchema
          },
          faces: {
            type: Type.ARRAY,
            description: 'Se isAiGenerated=true, retorne []. Senão, lista obrigatória de caixas delimitadoras APENAS dos rostos humanos (da testa ao queixo, nunca o corpo inteiro) visíveis na imagem.',
            items: boundingBoxItemsSchema
          }
        },
        propertyOrdering: [
          'isAiGenerated',
          'isAppropriate',
          'isUrbanEnvironment',
          'hasTrafficInfractionVehicle',
          'isRearView',
          'possibleCredential',
          'verification',
          'vehiclePlate',
          'urbanDescription',
          'rejectionReason',
          'plates',
          'faces'
        ]
      }
    : {
        type: Type.OBJECT,
        properties: {
          isAiGenerated: {
            type: Type.BOOLEAN,
            description: 'PRIMEIRA VERIFICAÇÃO: True se a imagem foi gerada ou criada/manipulada sinteticamente por IA (difusão, GAN, CGI/render, artefatos visuais de IA). Se true, interrompa a análise do restante e preencha valores padrão vazios nos demais campos.'
          },
          isAppropriate: {
            type: Type.BOOLEAN,
            description: 'Se isAiGenerated=true, retorne true. Senão, true (imagem adequada) ou false APENAS para conteúdo impróprio (pornografia, violência, gore).'
          },
          hasVehicle: {
            type: Type.BOOLEAN,
            description: 'Se isAiGenerated=true, retorne false. Senão, true SOMENTE se houver um veículo estacionado sobre o piso da vaga auditada em primeiro plano. Se o piso da vaga em primeiro plano estiver vazio (mesmo com veículos ao fundo ou em vagas vizinhas), defina obrigatoriamente false.'
          },
          isRearView: {
            type: Type.BOOLEAN,
            description: 'Se isAiGenerated=true, retorne false. Senão, true SOMENTE se a foto mostrar a traseira (porta-malas, lanternas traseiras, vidro traseiro) do veículo principal E esse veículo NÃO for uma moto/motocicleta (apenas carros, SUVs, picapes, vans, caminhões ou ônibus). Se for moto ou visão dianteira, retorne false.'
          },
          possibleCredential: {
            type: Type.BOOLEAN,
            description: `Avalie ANTES de verification (se hasVehicle=false, retorne false). ${CREDENTIAL_SCHEMA_DESCRIPTION}`
          },
          verification: {
            type: Type.STRING,
            description: 'Se isAiGenerated=true, retorne "". Senão: "transferencia" (se a área de transferência zebrada estiver obstruída/invadida por veículo, moto, roda ou objeto, inclusive quando hasVehicle for false), "rampa obstruida" (se rampa de acessibilidade/rebaixamento de guia estiver bloqueada por veículo/obstáculo, inclusive quando hasVehicle for false), "faixa de pedestres", "Vaga exclusiva" (somente se hasVehicle=true E possibleCredential=false) ou "" (se possibleCredential=true ou sem infração).'
          },
          rejectionReason: {
            type: Type.STRING,
            description: 'Se isAiGenerated=true, retorne "Fotos geradas por IA não são permitidas. Envie uma foto real tirada no local.". Retorne "" se verification for "transferencia" ou "rampa obstruida", ou se hasVehicle e isAppropriate forem true. Caso contrário, detalhe o motivo.'
          },
          vehiclePlate: {
            type: Type.STRING,
            description: 'Se isAiGenerated=true, retorne "". Senão, texto alfanumérico (apenas letras e números em maiúsculas, sem espaços ou hífens, ex: "ABC1D23") da placa do veículo na vaga auditada, se visível e legível. Se não estiver visível ou legível, retorne "".'
          },
          plates: {
            type: Type.ARRAY,
            description: 'Se isAiGenerated=true, retorne []. Senão, lista com box_2d [ymin, xmin, ymax, xmax] (0 a 1000) de TODAS as placas de veículos visíveis na imagem (independentemente de o veículo ser o principal, adjacente ou ao fundo). Se não houver, [].',
            items: plateBox2dItemSchema
          },
          faces: {
            type: Type.ARRAY,
            description: 'Se isAiGenerated=true, retorne []. Senão, lista com box_2d [ymin, xmin, ymax, xmax] (0 a 1000) delimitando EXCLUSIVAMENTE o rosto/cabeça humana (da testa ao queixo, de orelha a orelha). PROIBIDO incluir tronco, roupas, pernas ou o corpo inteiro do pedestre. Se não houver, [].',
            items: faceBox2dItemSchema
          }
        },
        propertyOrdering: [
          'isAiGenerated',
          'isAppropriate',
          'hasVehicle',
          'isRearView',
          'possibleCredential',
          'verification',
          'rejectionReason',
          'vehiclePlate',
          'plates',
          'faces'
        ]
      };

  let lastError: unknown = null;

  for (const model of CANDIDATE_MODELS) {
    try {
      const response: GenerateContentResponse = await client.models.generateContent({
        model,
        contents: { parts: [imagePart, { text: prompt }] },
        config: {
          responseMimeType: 'application/json',
          responseSchema: schema
        }
      });

      const rawText = response.text ? response.text.trim() : '';
      const jsonMatch = rawText.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        throw new Error(`Modelo ${model} retornou resposta vazia ou sem JSON.`);
      }

      const parsed = JSON.parse(jsonMatch[0]);
      const isAiGenerated = Boolean(parsed.isAiGenerated);

      if (isAiGenerated) {
        const aiReason =
          (typeof parsed.rejectionReason === 'string' && parsed.rejectionReason.trim().slice(0, 300)) ||
          'Fotos geradas por IA não são permitidas. Envie uma foto real tirada no local.';
        console.log(`[geminiService] Foto rejeitada na 1ª verificação por ser gerada por IA (${model}).`);
        return {
          isAiGenerated: true,
          hasVehicle: false,
          isAppropriate: true,
          possibleCredential: false,
          isRearView: false,
          isUrbanEnvironment: false,
          hasTrafficInfractionVehicle: false,
          urbanDescription: '',
          rejectionReason: aiReason,
          plates: [],
          faces: [],
          verification: '',
          vehiclePlate: '',
          apiError: false
        };
      }

      const plates = sanitizeAndNormalizeBoxes(parsed.plates);
      const faces = sanitizeAndNormalizeBoxes(parsed.faces);
      const verification = typeof parsed.verification === 'string' ? parsed.verification.trim() : '';
      const possibleCredential = Boolean(parsed.possibleCredential);
      const isRearView = Boolean(parsed.isRearView);
      const vehiclePlate = normalizeVehiclePlate(parsed.vehiclePlate);

      if (isUrbanMode) {
        const isAppropriate = Boolean(parsed.isAppropriate);
        const isUrbanEnvironment = parsed.isUrbanEnvironment !== undefined ? Boolean(parsed.isUrbanEnvironment) : true;
        const hasTrafficInfractionVehicle = Boolean(parsed.hasTrafficInfractionVehicle);
        const urbanDescription = typeof parsed.urbanDescription === 'string'
          ? parsed.urbanDescription.trim().slice(0, 300)
          : '';

        let rejectionReason = '';
        if (!isAppropriate) {
          rejectionReason = 'foto inapropriada';
        } else if (!isUrbanEnvironment) {
          rejectionReason =
            (typeof parsed.rejectionReason === 'string' && parsed.rejectionReason.trim().slice(0, 300)) ||
            'A foto enviada não parece mostrar uma calçada, via pública ou ambiente urbano.';
        }

        console.log(
          `[geminiService] Sucesso (Urbana/Auto) com ${model}. Apropriada: ${isAppropriate}, Ambiente urbano: ${isUrbanEnvironment}, Veículo infração: ${hasTrafficInfractionVehicle}, Traseira: ${isRearView}, Possível credencial: ${possibleCredential}, Placas: ${plates.length}, Rostos: ${faces.length}`
        );

        return {
          isAiGenerated: false,
          hasVehicle: hasTrafficInfractionVehicle,
          isAppropriate,
          possibleCredential,
          isRearView,
          isUrbanEnvironment,
          hasTrafficInfractionVehicle,
          urbanDescription,
          rejectionReason,
          plates,
          faces,
          verification,
          vehiclePlate,
          apiError: false
        };
      }

      console.log(
        `[geminiService] Sucesso com ${model}. Placas encontradas: ${plates.length}, Rostos encontrados: ${faces.length}, Possível credencial: ${possibleCredential}, Traseira: ${isRearView}, Verificação: "${verification}"`
      );

      const parsedRejectionReason = typeof parsed.rejectionReason === 'string' ? parsed.rejectionReason.trim().slice(0, 300) : '';

      const verifLower = verification.toLowerCase();
      const isTransferenciaOrRampa =
        verifLower.includes('transfer') ||
        verifLower.includes('rampa') ||
        verifLower.includes('rebaix');

      return {
        isAiGenerated: false,
        hasVehicle: Boolean(parsed.hasVehicle),
        isAppropriate: Boolean(parsed.isAppropriate),
        possibleCredential,
        isRearView,
        rejectionReason:
          !parsed.isAppropriate
            ? parsedRejectionReason || 'A imagem enviada não atende às diretrizes de uso.'
            : !parsed.hasVehicle && !isTransferenciaOrRampa
              ? parsedRejectionReason || 'Nenhum veículo identificado na imagem.'
              : '',
        plates,
        faces,
        verification,
        vehiclePlate,
        apiError: false
      };
    } catch (err) {
      lastError = err;
      const errMsg = err instanceof Error ? err.message : String(err);
    }
  }

  return {
    ...defaultFailure,
    rejectionReason: 'Instabilidade temporária no serviço de IA (Google Gemini). Por favor, tente novamente em alguns instantes.',
    apiError: true
  };
}

/**
 * Análise exclusiva para a 2ª foto de uma denúncia de infração de trânsito:
 * - Verifica PRIMEIRO se a imagem foi gerada por IA ("isAiGenerated")
 * - Aplica as máscaras de privacidade LGPD (placas e rostos/cabeça)
 * - Verifica se há possível credencial visível no painel/para-brisa ("possibleCredential")
 * - Extrai momentaneamente a placa do veículo (vehiclePlate) para verificar que corresponde ao mesmo veículo da 1ª foto
 */
export async function analyzeSecondTrafficPhoto(
  client: GoogleGenAI | null,
  imageBase64: string
): Promise<SecondTrafficPhotoAnalysisResult> {
  const defaultFailure: SecondTrafficPhotoAnalysisResult = {
    isAiGenerated: false,
    isAppropriate: false,
    possibleCredential: false,
    vehiclePlate: '',
    plates: [],
    faces: [],
    rejectionReason: 'Não foi possível analisar a segunda foto enviada. Tente novamente.',
    apiError: false
  };

  if (!client) {
    return {
      ...defaultFailure,
      rejectionReason: 'Chave do serviço de IA não configurada. Verifique as configurações de ambiente.',
      apiError: true
    };
  }

  const secondPhotoPrompt = `Audite a segunda foto (frontal/complementar) da denúncia de trânsito para verificar se há credencial no painel/para-brisa, ler a placa do veículo para conferência com a 1ª foto e colocar as máscaras de privacidade em placas e rostos. Retorne o JSON:

DIRETRIZES:
1. PRIMEIRA VERIFICAÇÃO OBRIGATÓRIA — Detecção de Imagem Gerada por IA ("isAiGenerated"):
- Avalie PRIMEIRO se a imagem foi gerada, renderizada ou criada/manipulada sinteticamente por Inteligência Artificial (ex: modelos de difusão como Midjourney/DALL-E/Imagen/Flux, GANs, CGI/renderização 3D, texturas plásticas/artificiais em veículos/asfalto, caracteres incoerentes/deformados típicos de IA em placas/letreiros, geometria/perspectiva/iluminação sintética inconsistente ou marcas d'água de geradores de IA). Fotos reais de câmera de celular (mesmo com compressão JPEG/WhatsApp, HDR comum ou baixa luz) devem receber "isAiGenerated": false.
- REGRA DE INTERRUPÇÃO IMEDIATA (CURTO-CIRCUITO): Se "isAiGenerated" for true, NÃO ANALISE O RESTANTE DA IMAGEM. Interrompa imediatamente as demais verificações e retorne valores padrão neutros nos demais campos: "isAppropriate": true, "possibleCredential": false, "vehiclePlate": "", "rejectionReason": "A 2ª foto foi identificada como gerada por IA e não é permitida. Envie uma foto real.", "plates": [], "faces": [].
- SOMENTE se "isAiGenerated" for false, prossiga com os itens 2 a 5 abaixo.
2. Moderação ("isAppropriate"):
- "isAppropriate": true (imagem adequada). false APENAS para conteúdo impróprio (pornografia, violência, gore).
3. Credencial no Para-brisa / Painel ("possibleCredential"):
${CREDENTIAL_DETECTION_GUIDELINES}
4. Leitura da Placa para Conferência ("vehiclePlate"):
- "vehiclePlate": texto alfanumérico (apenas letras e números em maiúsculas, sem espaços ou hífens, ex: "ABC1D23") da placa do veículo principal na foto, se estiver visível e legível. Se a placa não estiver visível ou legível, retorne "".
5. Máscaras de Privacidade LGPD ("plates" e "faces"):
- "plates": lista com box_2d [ymin, xmin, ymax, xmax] (0 a 1000) de TODAS as placas de veículos visíveis na imagem. Se não houver placas visíveis, retorne [].
- "faces": lista com box_2d [ymin, xmin, ymax, xmax] (0 a 1000) delimitando ESTRITAMENTE a região do ROSTO/CABEÇA humana (ymin no topo da testa/cabeça e ymax no queixo; xmin e xmax de orelha a orelha). PROIBIDO incluir pescoço, ombros, tronco, roupas, pernas ou o corpo inteiro da pessoa/pedestre. Se não houver rostos visíveis, retorne [].`;

  const { data, mimeType } = parseBase64Image(imageBase64);
  const imagePart = {
    inlineData: {
      mimeType,
      data
    }
  };

  const plateBox2dItemSchema = {
    type: Type.OBJECT,
    properties: {
      box_2d: {
        type: Type.ARRAY,
        items: { type: Type.NUMBER },
        description: 'Coordenadas [ymin, xmin, ymax, xmax] de 0 a 1000 cobrindo a placa do veículo.'
      }
    },
    propertyOrdering: ['box_2d']
  };

  const faceBox2dItemSchema = {
    type: Type.OBJECT,
    properties: {
      box_2d: {
        type: Type.ARRAY,
        items: { type: Type.NUMBER },
        description: 'Coordenadas [ymin, xmin, ymax, xmax] de 0 a 1000 delimitando ESTRITAMENTE o rosto humano (ymin=testa, ymax=queixo, xmin/xmax=orelhas). NUNCA inclua tronco, roupas ou corpo inteiro.'
      }
    },
    propertyOrdering: ['box_2d']
  };

  const schema = {
    type: Type.OBJECT,
    properties: {
      isAiGenerated: {
        type: Type.BOOLEAN,
        description: 'PRIMEIRA VERIFICAÇÃO: True se a imagem foi gerada ou criada/manipulada sinteticamente por IA (difusão, GAN, CGI/render, artefatos visuais de IA). Se true, interrompa a análise do restante e preencha valores padrão vazios nos demais campos.'
      },
      isAppropriate: {
        type: Type.BOOLEAN,
        description: 'Se isAiGenerated=true, retorne true. Senão, true (imagem adequada) ou false APENAS para conteúdo impróprio (pornografia, violência, gore).'
      },
      possibleCredential: {
        type: Type.BOOLEAN,
        description: CREDENTIAL_SCHEMA_DESCRIPTION
      },
      vehiclePlate: {
        type: Type.STRING,
        description: 'Se isAiGenerated=true, retorne "". Senão, texto alfanumérico (apenas letras e números em maiúsculas, sem espaços ou hífens, ex: "ABC1D23") da placa do veículo principal na imagem, se visível e legível. Caso contrário, "".'
      },
      rejectionReason: {
        type: Type.STRING,
        description: 'Se isAiGenerated=true, retorne "A 2ª foto foi identificada como gerada por IA e não é permitida. Envie uma foto real.". Caso contrário, "".'
      },
      plates: {
        type: Type.ARRAY,
        description: 'Se isAiGenerated=true, retorne []. Senão, lista com box_2d [ymin, xmin, ymax, xmax] (0 a 1000) de TODAS as placas de veículos visíveis na imagem. Se não houver, [].',
        items: plateBox2dItemSchema
      },
      faces: {
        type: Type.ARRAY,
        description: 'Se isAiGenerated=true, retorne []. Senão, lista com box_2d [ymin, xmin, ymax, xmax] (0 a 1000) delimitando EXCLUSIVAMENTE o rosto/cabeça humana (da testa ao queixo, de orelha a orelha). PROIBIDO incluir tronco, roupas, pernas ou o corpo inteiro. Se não houver, [].',
        items: faceBox2dItemSchema
      }
    },
    propertyOrdering: [
      'isAiGenerated',
      'isAppropriate',
      'possibleCredential',
      'vehiclePlate',
      'rejectionReason',
      'plates',
      'faces'
    ]
  };

  for (const model of CANDIDATE_MODELS) {
    try {
      const response: GenerateContentResponse = await client.models.generateContent({
        model,
        contents: { parts: [imagePart, { text: secondPhotoPrompt }] },
        config: {
          responseMimeType: 'application/json',
          responseSchema: schema
        }
      });

      const rawText = response.text ? response.text.trim() : '';
      const jsonMatch = rawText.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        throw new Error(`Modelo ${model} retornou resposta vazia ou sem JSON na 2ª foto.`);
      }

      const parsed = JSON.parse(jsonMatch[0]);
      const isAiGenerated = Boolean(parsed.isAiGenerated);

      if (isAiGenerated) {
        const aiSecondReason =
          (typeof parsed.rejectionReason === 'string' && parsed.rejectionReason.trim().slice(0, 300)) ||
          'A 2ª foto foi identificada como gerada por IA e não é permitida. Envie uma foto real.';
        console.log(`[geminiService] 2ª foto rejeitada na 1ª verificação por ser gerada por IA (${model}).`);
        return {
          isAiGenerated: true,
          isAppropriate: true,
          possibleCredential: false,
          vehiclePlate: '',
          plates: [],
          faces: [],
          rejectionReason: aiSecondReason,
          apiError: false
        };
      }

      const isAppropriate = Boolean(parsed.isAppropriate);
      const possibleCredential = Boolean(parsed.possibleCredential);
      const vehiclePlate = normalizeVehiclePlate(parsed.vehiclePlate);
      const plates = sanitizeAndNormalizeBoxes(parsed.plates);
      const faces = sanitizeAndNormalizeBoxes(parsed.faces);

      console.log(
        `[geminiService] Sucesso (2ª foto trânsito) com ${model}. Possível credencial: ${possibleCredential}, Placas mascaradas: ${plates.length}, Rostos mascarados: ${faces.length}, Placa legível: ${Boolean(vehiclePlate)}`
      );

      return {
        isAiGenerated: false,
        isAppropriate,
        possibleCredential,
        vehiclePlate,
        plates,
        faces,
        rejectionReason: isAppropriate ? '' : 'A segunda foto enviada não atende às diretrizes de uso.',
        apiError: false
      };
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : String(err);
      console.warn(`[geminiService] Tentativa de análise da 2ª foto falhou no modelo ${model}: ${errMsg}`);
    }
  }

  return {
    ...defaultFailure,
    rejectionReason: 'Instabilidade temporária no serviço de IA (Google Gemini). Por favor, tente novamente em alguns instantes.',
    apiError: true
  };
}

export async function isCarInImage(
  client: GoogleGenAI | null,
  imageBase64: string
): Promise<boolean> {
  const result = await analyzeIncidentImage(client, imageBase64);
  return !result.isAiGenerated && result.hasVehicle && result.isAppropriate;
}

export async function getSensitiveContentBoundingBoxes(
  client: GoogleGenAI | null,
  imageBase64: string
): Promise<{ plates: BoundingBox[], faces: BoundingBox[] }> {
  const result = await analyzeIncidentImage(client, imageBase64);
  return {
    plates: result.plates,
    faces: result.faces
  };
}

/**
 * Compara duas fotos de infrações de trânsito registradas num intervalo de até 2 minutos
 * e raio de até 10 metros, perguntando ao Gemini se o(s) veículo(s) podem ser o(s) mesmo(s),
 * inclusive se fotografados de outro ângulo, distância ou perspectiva.
 */
export async function compareVehicleDuplicityWithGemini(
  client: GoogleGenAI | null,
  existingImageBase64: string,
  newImageBase64: string
): Promise<DuplicateComparisonResult> {
  if (!client || !existingImageBase64 || !newImageBase64) {
    return {
      isPossibleDuplicate: false,
      confidence: 'baixa',
      reason: 'Dados insuficientes para comparação.',
      apiError: true
    };
  }

  const parsedExisting = parseBase64Image(existingImageBase64);
  const parsedNew = parseBase64Image(newImageBase64);

  const existingImagePart = {
    inlineData: {
      mimeType: parsedExisting.mimeType,
      data: parsedExisting.data
    }
  };

  const newImagePart = {
    inlineData: {
      mimeType: parsedNew.mimeType,
      data: parsedNew.data
    }
  };

  const prompt = `
Compare estas duas fotos de denúncia de infração de trânsito registradas num raio de 10 metros nos últimos 2 minutos.
A Imagem 1 é a primeira denúncia registrada e a Imagem 2 é a nova denúncia.

Analise se os veículos em destaque nas duas imagens PODEM SER OS MESMOS veículos (mesmo carro/moto/caminhonete/utilitário estacionado no mesmo local), ainda que tenham sido fotografados de OUTRO ÂNGULO, outra distância ou outra perspectiva (por exemplo: frente vs traseira, lateral esquerda vs lateral direita, mais perto vs mais longe).

Considere:
- Tipo de carroceria (hatch, sedan, SUV, picape, moto, van, etc.), cor, formato dos faróis/lanternas, rodas, vidros, adesivos ou detalhes visuais.
- O ambiente ao redor (mesma vaga, calçada, parede, pintura no solo, árvores ou fachada).
- Ignore o desfoque de privacidade nas placas e rostos humanos.
- Se houver possibilidade razoável de que seja o mesmo veículo visto de outro ângulo ou do mesmo ângulo no mesmo local, retorne "isPossibleDuplicate": true.
- Somente retorne "isPossibleDuplicate": false se os veículos forem claramente diferentes (ex: cores incompatíveis, modelos/portes totalmente distintos).

Retorne estritamente o JSON:
{"isPossibleDuplicate": bool, "confidence": "alta" | "media" | "baixa", "reason": str}
`;

  const schema = {
    type: Type.OBJECT,
    properties: {
      isPossibleDuplicate: {
        type: Type.BOOLEAN,
        description: 'True se os veículos nas duas imagens puderem ser os mesmos, mesmo que de outro ângulo.'
      },
      confidence: {
        type: Type.STRING,
        description: 'Nível de confiança: "alta", "media" ou "baixa".'
      },
      reason: {
        type: Type.STRING,
        description: 'Breve justificativa em português explicando a comparação visual.'
      }
    },
    propertyOrdering: ['isPossibleDuplicate', 'confidence', 'reason']
  };

  for (const model of CANDIDATE_MODELS) {
    try {
      const response: GenerateContentResponse = await client.models.generateContent({
        model,
        contents: {
          parts: [
            { text: 'Imagem 1 (Denúncia anterior):' },
            existingImagePart,
            { text: 'Imagem 2 (Nova denúncia):' },
            newImagePart,
            { text: prompt }
          ]
        },
        config: {
          responseMimeType: 'application/json',
          responseSchema: schema
        }
      });

      const rawText = response.text ? response.text.trim() : '';
      const jsonMatch = rawText.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        throw new Error(`Modelo ${model} retornou resposta vazia na comparação de duplicidade.`);
      }

      const parsed = JSON.parse(jsonMatch[0]);
      const isPossibleDuplicate = Boolean(parsed.isPossibleDuplicate);
      const confidence = typeof parsed.confidence === 'string' ? parsed.confidence.trim() : 'media';
      const reason = typeof parsed.reason === 'string' ? parsed.reason.trim() : '';

      console.log(
        `[geminiService] Comparação anti-duplicidade (${model}): isPossibleDuplicate=${isPossibleDuplicate}, confidence=${confidence}, reason="${reason}"`
      );

      return {
        isPossibleDuplicate,
        confidence,
        reason,
        apiError: false
      };
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : String(err);
      console.warn(`[geminiService] Tentativa de comparação falhou no modelo ${model}: ${errMsg}`);
    }
  }

  return {
    isPossibleDuplicate: false,
    confidence: 'baixa',
    reason: 'Não foi possível concluir a comparação por IA no momento.',
    apiError: true
  };
}