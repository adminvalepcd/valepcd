import { generateIncidentShareCardFile } from './imageProcessor';
import { getCurrentMulteiAdminIdToken, uploadResolutionShareCard } from './firebaseService';

/**
 * Cliente do recurso "Me avise quando resolver" (proposta_aviso_resolucao.md).
 * Toda a lógica sensível (códigos, e-mails, envio) fica no servidor; aqui só há chamadas à API.
 */

const API_BASE = '/api/multei/avisos';

const extractMessage = (err: any, fallback: string) => {
  const msg = err?.data?.statusMessage || err?.statusMessage || '';
  // Mensagens do servidor são textos genéricos controlados por nós (sem detalhes internos)
  return typeof msg === 'string' && msg.length > 0 && msg.length < 200 ? msg : fallback;
};

export async function requestResolutionAlertCode(input: {
  ocorrenciaId: string;
  email: string;
  turnstileToken: string;
}): Promise<{ emailMascarado: string }> {
  try {
    const res = await $fetch<{ ok: boolean; emailMascarado: string }>(`${API_BASE}/solicitar-codigo`, {
      method: 'POST',
      body: {
        ocorrenciaId: input.ocorrenciaId,
        email: input.email,
        consentimento: true,
        turnstileToken: input.turnstileToken
      }
    });
    return { emailMascarado: res.emailMascarado };
  } catch (err) {
    throw new Error(extractMessage(err, 'Não foi possível enviar o código agora. Tente novamente.'));
  }
}

export async function confirmResolutionAlertCode(input: {
  ocorrenciaId: string;
  email: string;
  codigo: string;
}): Promise<void> {
  try {
    await $fetch(`${API_BASE}/confirmar`, { method: 'POST', body: input });
  } catch (err) {
    throw new Error(extractMessage(err, 'Não foi possível confirmar o código agora. Tente novamente.'));
  }
}

export async function cancelResolutionAlert(token: string): Promise<'cancelado' | 'inexistente'> {
  try {
    const res = await $fetch<{ status: 'cancelado' | 'inexistente' }>(`${API_BASE}/cancelar`, {
      method: 'POST',
      body: { token }
    });
    return res.status;
  } catch (err) {
    throw new Error(extractMessage(err, 'Não foi possível cancelar agora. Tente novamente.'));
  }
}

export interface ResolutionAlertIncident {
  ocorrenciaId: string;
  photoUrl?: string;
  resolvedPhotoUrl?: string;
  descricao?: string;
  rua?: string;
  bairro?: string;
  cidade?: string;
  estado?: string;
  latitude?: number;
  longitude?: number;
  timestamp?: string;
}

async function buildAndUploadCard(inc: ResolutionAlertIncident): Promise<string> {
  if (!inc.photoUrl && !inc.resolvedPhotoUrl) return '';
  try {
    const locationText = [
      [inc.rua, inc.bairro].filter(Boolean).join(', '),
      [inc.cidade, inc.estado].filter(Boolean).join(' - ')
    ]
      .filter(Boolean)
      .join(' • ');
    const file = await generateIncidentShareCardFile(
      {
        photoUrl: inc.photoUrl || inc.resolvedPhotoUrl || '',
        resolvedPhotoUrl: inc.resolvedPhotoUrl || '',
        isResolved: true,
        natureza: 'urbana',
        descricao: inc.descricao,
        cidade: inc.cidade,
        estado: inc.estado,
        locationText,
        latitude: Number(inc.latitude),
        longitude: Number(inc.longitude),
        timestamp: inc.timestamp
      } as any,
      'image/jpeg'
    );
    return await uploadResolutionShareCard(file, inc.ocorrenciaId);
  } catch {
    // Sem cartão: o e-mail sai sem a imagem, com o link "Ver no mapa"
    return '';
  }
}

/**
 * Disparado pelo painel depois que a ocorrência passa a "resolvida" (parceria declara ou
 * moderação/parceria confirma a correção de um cidadão). Não bloqueia a interface e nunca
 * lança erro para quem chamou: falhas ficam só no console, sem dados pessoais.
 */
export interface ResolutionAlertDispatchResult {
  enviados: number;
  falhou: boolean;
  pendentes: boolean;
}

export async function triggerResolutionAlerts(
  inc: ResolutionAlertIncident,
  origem: 'declaracao' | 'confirmacao'
): Promise<ResolutionAlertDispatchResult> {
  let enviados = 0;
  let falhou = false;
  let pendentes = false;
  try {
    const cardUrl = await buildAndUploadCard(inc);
    // Várias chamadas curtas (limite de tempo das funções na Vercel); para em caso de falha repetida
    for (let attempt = 0; attempt < 8; attempt++) {
      const token = await getCurrentMulteiAdminIdToken();
      const res = await $fetch<{
        enviados: number;
        pendentes: boolean;
        falhas?: number;
        emAndamento?: boolean;
      }>(`${API_BASE}/notificar-resolucao`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: { ocorrenciaId: inc.ocorrenciaId, origem, cardUrl }
      });
      enviados += Number(res.enviados || 0);
      pendentes = Boolean(res.pendentes);
      if (!res.pendentes) break;
      if ((res.falhas || 0) > 0 && !res.enviados) {
        falhou = true;
        break;
      }
      await new Promise((r) => setTimeout(r, res.emAndamento ? 3000 : 400));
    }
  } catch {
    falhou = true;
    console.warn('[multei-avisos] Não foi possível concluir o envio dos avisos de resolução.');
  }
  return { enviados, falhou, pendentes };
}

/** Moderação removeu a ocorrência do mapa: exclui as inscrições sem enviar nada. */
export async function discardResolutionAlerts(ocorrenciaId: string): Promise<void> {
  try {
    const token = await getCurrentMulteiAdminIdToken();
    await $fetch(`${API_BASE}/descartar`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: { ocorrenciaId }
    });
  } catch {
    console.warn('[multei-avisos] Não foi possível excluir as inscrições da ocorrência removida.');
  }
}
