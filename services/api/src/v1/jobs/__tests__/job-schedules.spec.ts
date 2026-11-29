import { JOB_NAMES } from '../job-names';
import { JOB_SCHEDULES, scheduleCron, syncJobSchedules } from '../job-schedules';

describe('job schedules', () => {
  it('has a unique id for every schedule and a job that exists', () => {
    const ids = JOB_SCHEDULES.map((schedule) => schedule.id);
    const known = new Set<string>(Object.values(JOB_NAMES));

    expect(new Set(ids).size).toBe(ids.length);
    expect(JOB_SCHEDULES.every((schedule) => known.has(schedule.job))).toBe(true);
  });

  it('keeps the cadences of the former repeatable jobs', () => {
    const cronOf = (id: string) => JOB_SCHEDULES.find((schedule) => schedule.id === id)?.cron;

    expect(cronOf('reducera-analytics-snapshot')).toBe('0 2 * * *');
    expect(cronOf('reducera-review-reminders')).toBe('0 18 * * *');
    expect(cronOf('reducera-prompt-evaluation')).toBe('0 * * * *');
  });

  it('pins every cron to the Jakarta timezone', () => {
    expect(scheduleCron(JOB_SCHEDULES[0]!)).toBe('CRON_TZ=Asia/Jakarta 0 2 * * *');
  });

  it('creates one schedule per job with its destination and returns the ids', async () => {
    const create = jest.fn().mockImplementation(async (request: { scheduleId: string }) => ({ scheduleId: request.scheduleId }));

    const synced = await syncJobSchedules({ schedules: { create } }, (job) => `https://api.example.com/api/v1/internal/jobs/${job}`);

    expect(synced).toEqual(JOB_SCHEDULES.map((schedule) => schedule.id));
    expect(create).toHaveBeenCalledTimes(JOB_SCHEDULES.length);
    expect(create).toHaveBeenCalledWith({
      scheduleId: 'reducera-analytics-snapshot',
      destination: 'https://api.example.com/api/v1/internal/jobs/analytics.snapshot',
      cron: 'CRON_TZ=Asia/Jakarta 0 2 * * *',
      body: JSON.stringify({ trigger: 'cron' }),
      headers: { 'Content-Type': 'application/json' },
      retries: 2,
    });
  });
});
