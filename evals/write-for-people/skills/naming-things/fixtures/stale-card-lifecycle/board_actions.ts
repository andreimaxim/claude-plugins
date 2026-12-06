import type { Card, CardStore } from "./stale_card_manager.ts";
import { StaleCardManager } from "./stale_card_manager.ts";

export async function addCardComment(
  store: CardStore,
  card: Card,
  _authorId: string,
  _body: string,
): Promise<void> {
  const manager = new StaleCardManager(store);
  await manager.restoreCardOnActivity(card);
}
