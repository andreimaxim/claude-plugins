export type CardActivityState = "active" | "semi_inactive" | "auto_closed";

export interface Card {
  id: string;
  title: string;
  state: CardActivityState;
  lastTouchedAt: Date;
  markedInactiveAt: Date | null;
  closedAt: Date | null;
}

export interface CardStore {
  listOpenCards(): Promise<Card[]>;
  save(card: Card): Promise<void>;
}

const MARK_INACTIVE_AFTER_DAYS = 30;
const AUTO_CLOSE_AFTER_DAYS = 90;

export class StaleCardManager {
  private readonly store: CardStore;

  constructor(store: CardStore) {
    this.store = store;
  }

  async processCardInactivity(now = new Date()): Promise<{ markedInactive: number; closed: number }> {
    const cards = await this.store.listOpenCards();
    let markedInactive = 0;
    let closed = 0;

    for (const card of cards) {
      const idleDays = (now.getTime() - card.lastTouchedAt.getTime()) / 86_400_000;
      if (idleDays >= AUTO_CLOSE_AFTER_DAYS) {
        card.state = "auto_closed";
        card.closedAt = now;
        await this.store.save(card);
        closed += 1;
      } else if (idleDays >= MARK_INACTIVE_AFTER_DAYS && card.state === "active") {
        card.state = "semi_inactive";
        card.markedInactiveAt = now;
        await this.store.save(card);
        markedInactive += 1;
      }
    }

    return { markedInactive, closed };
  }

  async restoreCardOnActivity(card: Card, now = new Date()): Promise<void> {
    card.lastTouchedAt = now;
    if (card.state === "semi_inactive") {
      card.state = "active";
      card.markedInactiveAt = null;
    }
    await this.store.save(card);
  }
}
