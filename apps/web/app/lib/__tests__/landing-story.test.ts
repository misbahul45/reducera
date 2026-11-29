import { describe, expect, it } from 'vitest';
import { STORY_FRAMES, formatScore } from '~/lib/landing-story';

describe('landing hero story', () => {
  it('recovers the misconception before moving on', () => {
    const [recovery, recovered, onward] = STORY_FRAMES;

    expect(recovery!.decision.rationaleKind).toBe('remediation');
    expect(recovery!.decision.topicId).toBe('l1-t02-debits-credits');
    expect(recovery!.verdict).toBe('Pulihkan dulu: Debit dan Kredit');
    expect(recovered!.decision).toMatchObject({ rationaleKind: 'progression', topicId: 'l1-t03-journal-entries' });
    expect(recovered!.reason).toBe('Prasyaratnya, Debit dan Kredit, sudah kamu kuasai.');
    expect(onward!.decision).toMatchObject({ rationaleKind: 'progression', topicId: 'l1-t04-ledger-accounts' });
  });

  it('colours the chosen concept and keeps passed ones mastered', () => {
    const onward = STORY_FRAMES[2]!;

    expect(onward.states['l1-t04-ledger-accounts']).toBe('next');
    expect(onward.states['l1-t03-journal-entries']).toBe('mastered');
    expect(STORY_FRAMES[0]!.states['l1-t02-debits-credits']).toBe('recovery');
  });

  it('writes scores with a decimal comma', () => {
    expect(formatScore(0.42)).toBe('0,42');
  });
});
