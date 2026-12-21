/**
 * One-shot button reader for game controllers.
 * A button counts once when it goes down and stays silent while it is held;
 * it only becomes pressable again after it has been released.
 */
export interface ButtonLatch {
  /** Feed the button's current state; true only on the frame it goes down. */
  press(index: number, down: boolean): boolean;
}

export function createButtonLatch(): ButtonLatch {
  const held: boolean[] = [];
  return {
    press(index, down) {
      const was = held[index] ?? false;
      held[index] = down;
      return down && !was;
    },
  };
}
