import { useState, useCallback, useEffect } from 'react';

/** Chave usada no localStorage para persistir o estado da barra lateral. */
const CHAVE_BARRA_LATERAL = 'outpost_barra_lateral_aberta';

/** Gerencia o estado aberto/fechado da barra lateral, persistido em localStorage. */
export function useMenuState() {
  // Lê o estado salvo ao iniciar; padrão: aberta (true).
  const [aberta, setAberta] = useState<boolean>(() => {
    try {
      const salvo = localStorage.getItem(CHAVE_BARRA_LATERAL);
      return salvo === null ? true : salvo === 'true';
    } catch {
      return true;
    }
  });

  // Persiste toda vez que o estado muda.
  useEffect(() => {
    try {
      localStorage.setItem(CHAVE_BARRA_LATERAL, String(aberta));
    } catch {
      // Ignora se localStorage não estiver disponível.
    }
  }, [aberta]);

  const alternar = useCallback(() => {
    setAberta((a) => !a);
  }, []);

  return { aberta, alternar, setAberta };
}
