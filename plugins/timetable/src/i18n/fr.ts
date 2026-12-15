import type { Notice } from '../session';

const several = (count: number) => count > 1;

/** The plugin's own strings (ADR 0031): a plugin does not share Kasten's dictionaries. */
export const fr = {
  /** The note's name when the settings give none, and its table's header when the plugin creates it. */
  noteName: 'Emploi du temps',
  timeColumn: 'Horaire',
  /** From Monday. */
  dayColumns: ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'],
  days: ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'],
  week: 'Ta semaine type',
  add: 'Ajouter un créneau',
  undo: 'Annuler la dernière modif',
  unreachable: 'Kasten ne répond pas. Je réessaie toutes les minutes.',
  missing: {
    title: 'Une semaine toute blanche.',
    text: (path: string) =>
      `Je la range dans ${path}, un simple tableau que tu peux aussi modifier dans Obsidian. La même semaine revient chaque semaine.`,
    create: 'Créer l’emploi du temps',
  },
  noTable: {
    title: 'La fiche est là, le tableau non.',
    text: (path: string) =>
      `Dans ${path}, je cherche un tableau avec une colonne d’horaires, puis les sept jours. Je ne touche à rien : ajoute-le à la main, comme ceci.`,
    open: 'Ouvrir la fiche',
  },
  unread: {
    count: (count: number) =>
      several(count)
        ? `${count} lignes du tableau que je ne sais pas lire`
        : 'Une ligne du tableau que je ne sais pas lire',
    hint: 'Je les laisse telles quelles. Une ligne commence par un horaire, comme 09:00-12:00, puis une case par jour.',
  },
  notices: {
    'changed-elsewhere':
      'La fiche a changé entre-temps (dans Obsidian ?). Je n’ai rien écrasé : ta modif n’est pas gardée, refais-la si besoin.',
    'not-saved': 'Ta modif n’a pas pu être enregistrée, je l’ai remise comme avant.',
    unreachable: 'Kasten ne répond plus. Tu vois la dernière version que j’ai lue.',
    'name-taken': 'Une fiche porte déjà ce nom, mais Kasten ne la montre pas. Choisis un autre nom dans les réglages.',
  } satisfies Record<Notice, string>,
  slot: (text: string, day: string, range: string) => `${text}, ${day} ${range}`,
  openLink: (name: string) => `Ouvrir ${name}`,
  linkMissing: (name: string) => `« ${name} » ne mène à aucune fiche.`,
  form: {
    create: 'Nouveau créneau',
    edit: 'Modifier le créneau',
    text: 'Quoi',
    day: 'Jour',
    start: 'Début',
    end: 'Fin',
    save: 'Enregistrer',
    remove: 'Supprimer',
    close: 'Fermer',
    noText: 'Il manque le quoi.',
    badTimes: 'Écris les heures comme 09:00 ou 9h30, la fin après le début.',
    taken: (text: string, range: string) => `La place est prise : ${text}, ${range}.`,
  },
};

export type Messages = typeof fr;
