import { JOB_NAMES, JobName } from './job-names';

export const JOB_SCHEDULE_TIMEZONE = 'Asia/Jakarta';

export interface JobSchedule {
  id: string;
  job: JobName;
  cron: string;
  payload: Record<string, unknown>;
}

export const JOB_SCHEDULES: readonly JobSchedule[] = [
  { id: 'reducera-analytics-snapshot', job: JOB_NAMES.analyticsSnapshot, cron: '0 2 * * *', payload: { trigger: 'cron' } },
  { id: 'reducera-review-reminders', job: JOB_NAMES.reviewReminders, cron: '0 18 * * *', payload: { trigger: 'cron' } },
  { id: 'reducera-prompt-evaluation', job: JOB_NAMES.promptEvaluation, cron: '0 * * * *', payload: { trigger: 'cron' } },
];

export interface ScheduleClient {
  schedules: {
    create(request: {
      scheduleId: string;
      destination: string;
      cron: string;
      body: string;
      headers: Record<string, string>;
      retries: number;
    }): Promise<{ scheduleId: string }>;
  };
}

export const scheduleCron = (schedule: JobSchedule): string => `CRON_TZ=${JOB_SCHEDULE_TIMEZONE} ${schedule.cron}`;

export async function syncJobSchedules(
  client: ScheduleClient,
  destinationFor: (job: string) => string,
  schedules: readonly JobSchedule[] = JOB_SCHEDULES,
): Promise<string[]> {
  const synced: string[] = [];
  for (const schedule of schedules) {
    const result = await client.schedules.create({
      scheduleId: schedule.id,
      destination: destinationFor(schedule.job),
      cron: scheduleCron(schedule),
      body: JSON.stringify(schedule.payload),
      headers: { 'Content-Type': 'application/json' },
      retries: 2,
    });
    synced.push(result.scheduleId);
  }
  return synced;
}
