/**
 * Data e hora do lançamento oficial do Multei. Antes disso, os itens novos do site
 * (menu e rodapé do Multei, balão de novidade e textos do card da página inicial)
 * ficam escondidos e o card mostra a versão da fase de testes.
 *
 * Para conferir antes da hora (prévia): adicione `?previa=multei` ao endereço.
 */
export const MULTEI_LAUNCH_AT = '2026-12-03T00:00:00-03:00'; // horário de Brasília

const LAUNCH_MS = Date.parse(MULTEI_LAUNCH_AT);
const MAX_TIMEOUT_MS = 2_147_483_647;

export function useMulteiLaunched() {
  const route = useRoute();
  const forcePreview = route.query?.previa === 'multei';

  // Calculado no servidor e reaproveitado no navegador (evita diferença na hidratação)
  const isLaunched = useState<boolean>('multei-launched', () => forcePreview || Date.now() >= LAUNCH_MS);

  if (import.meta.client) {
    onMounted(() => {
      if (forcePreview) {
        isLaunched.value = true;
        return;
      }
      const check = () => {
        isLaunched.value = Date.now() >= LAUNCH_MS;
      };
      check();
      // Se a página ficar aberta na virada, os itens aparecem sem precisar recarregar
      const wait = LAUNCH_MS - Date.now();
      if (!isLaunched.value && wait > 0 && wait < MAX_TIMEOUT_MS) {
        const timer = setTimeout(check, wait + 500);
        onBeforeUnmount(() => clearTimeout(timer));
      }
    });
  }

  return isLaunched;
}
