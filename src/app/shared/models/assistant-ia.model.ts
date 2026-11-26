/**
 * Fonctionnalité ajoutée (refonte page détail offre candidat) : assistant IA
 * conversationnel sur une offre précise. Sans état côté serveur : l'historique
 * est conservé côté client et renvoyé à chaque appel (même approche que
 * l'analyse IA du CV).
 */
export interface ChatTurnAssistant {
  role: 'user' | 'assistant';
  content: string;
}

export interface AssistantOffreResponse {
  reponse: string;
  suggestions: string[];
}
