const SURNAME_PARTICLES = new Set([
  'da',
  'de',
  'del',
  'della',
  'des',
  'di',
  'du',
  'el',
  'al',
  'la',
  'le',
  'van',
  'von',
]);

function isAllUpperWord(word: string): boolean {
  const letters = word.replace(/[^A-Za-zÀ-ÖØ-öø-ÿ]/g, '');
  return letters.length >= 2 && letters === letters.toUpperCase() && letters !== letters.toLowerCase();
}

/**
 * Extrait uniquement le ou les prénoms depuis le nom complet de l'utilisateur
 * pour personnaliser la salutation du tableau de bord.
 */
export function extractFirstNames(fullName?: string | null): string {
  const cleaned = (fullName || '').trim().replace(/\s+/g, ' ');
  if (!cleaned) return 'Bienvenue';

  const parts = cleaned.split(' ');
  if (parts.length === 1) return parts[0];

  // Cas fréquent "NOM Prénom(s)" (ex: "KOUASSI Jean Marc")
  if (isAllUpperWord(parts[0]) && parts.slice(1).some((p) => !isAllUpperWord(p))) {
    return parts.slice(1).join(' ');
  }

  // Cas "Prénom(s) NOM" avec nom en majuscules (ex: "Jean Marc KOUASSI")
  if (isAllUpperWord(parts[parts.length - 1]) && !isAllUpperWord(parts[0])) {
    let end = parts.length - 1;
    while (end > 1 && isAllUpperWord(parts[end - 1])) {
      end -= 1;
    }
    return parts.slice(0, end).join(' ');
  }

  // Cas standard "Prénom(s) Nom" (ex: "Camille Laurent", "Jean Marc Koffi", "Camille de Gaulle")
  let end = parts.length - 1;
  while (end > 1 && SURNAME_PARTICLES.has(parts[end - 1].toLowerCase())) {
    end -= 1;
  }
  return parts.slice(0, end).join(' ');
}
