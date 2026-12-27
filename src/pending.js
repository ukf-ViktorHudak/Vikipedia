// Zmazanie, ktoré sa dá vrátiť: vec hneď zmizne z obrazovky, ale z databázy sa zmaže až po chvíli.
// Vďaka tomu „Späť“ vráti presne tú istú vec (aj s tým, kto ju pridal).

/**
 * commit(col, id) = naozajstné zmazanie, changed(col) = prekresli zoznamy, failed(e) = zmazanie sa nepodarilo.
 */
export function createPending({ commit, changed, failed, delay = 5000 }) {
  const hidden = new Map(); // 'kolekcia/id' → { col, id, timer }
  const run = (key) => {
    const x = hidden.get(key);
    if (!x?.timer) return;
    clearTimeout(x.timer);
    x.timer = null; // ostane skryté, kým zmazanie nepotvrdí databáza
    Promise.resolve().then(() => commit(x.col, x.id)).catch((e) => { hidden.delete(key); changed(x.col); failed?.(e); });
  };
  return {
    isHidden: (col, id) => hidden.has(`${col}/${id}`),
    /** Skryje vec a naplánuje zmazanie. Vráti funkciu „Späť“ (false, ak už je neskoro). */
    remove(col, id) {
      const key = `${col}/${id}`;
      if (!hidden.has(key)) hidden.set(key, { col, id, timer: setTimeout(() => run(key), delay) });
      changed(col);
      return () => {
        const x = hidden.get(key);
        if (!x?.timer) return false;
        clearTimeout(x.timer);
        hidden.delete(key);
        changed(col);
        return true;
      };
    },
    /** Zmaže hneď všetko, čo čaká (keď sa appka zatvára). Vráti, či niečo čakalo. */
    flush() {
      const waiting = [...hidden].filter(([, x]) => x.timer).map(([key]) => key);
      waiting.forEach(run);
      return waiting.length > 0;
    },
  };
}
