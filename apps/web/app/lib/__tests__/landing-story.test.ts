import { describe, expect, it } from 'vitest';
import { LANDING_CONCEPTS } from '~/lib/landing-graph';
import { CONCEPT_NAMES, LEVEL_NAMES } from '~/lib/landing-concept-names';
import { DEBIT_CREDIT, EQUATION, STORY_FRAMES, formatPercent, formatScore, frameFor } from '~/lib/landing-story';

describe('landing hero story', () => {
  it('strengthens the misconception before moving on', () => {
    const [recovery, recovered, onward] = STORY_FRAMES;

    expect(recovery!.decision).toMatchObject({ rationaleKind: 'remediation', topicId: DEBIT_CREDIT });
    expect(recovery!.concept).toBe('Debit dan Kredit');
    expect(recovery!.measured).toEqual({ name: 'Debit dan Kredit', value: 0.42, isPrerequisite: false });
    expect(recovered!.decision).toMatchObject({ rationaleKind: 'progression', topicId: 'l1-t03-journal-entries' });
    expect(recovered!.measured).toEqual({ name: 'Debit dan Kredit', value: 0.74, isPrerequisite: true });
    expect(onward!.decision).toMatchObject({ rationaleKind: 'progression', topicId: 'l1-t04-ledger-accounts' });
  });

  it('colours the chosen concept and keeps passed ones mastered', () => {
    expect(STORY_FRAMES[2]!.states['l1-t04-ledger-accounts']).toBe('next');
    expect(STORY_FRAMES[2]!.states['l1-t03-journal-entries']).toBe('mastered');
    expect(STORY_FRAMES[0]!.states[DEBIT_CREDIT]).toBe('recovery');
  });

  it('keeps recommending the misconception after a wrong answer', () => {
    const frame = frameFor({ mastery: { [EQUATION]: 0.82, [DEBIT_CREDIT]: 0.36 }, misconceptions: [DEBIT_CREDIT] });

    expect(frame.decision.rationaleKind).toBe('remediation');
  });

  it('names every concept and level in Indonesian', () => {
    expect(LANDING_CONCEPTS.filter((concept) => !CONCEPT_NAMES[concept.id])).toEqual([]);
    expect(LEVEL_NAMES).toHaveLength(4);
  });

  it('formats numbers the Indonesian way', () => {
    expect(formatScore(0.42)).toBe('0,42');
    expect(formatPercent(0.86)).toBe('86%');
  });
});
