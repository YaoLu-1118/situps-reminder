
export default async () => {
  const secret = process.env.CRON_SECRET;

  if (!secret) {
    throw new Error("CRON_SECRET is not configured");
  }

  const response = await fetch(
    "https://situps-reminder.netlify.app/api/cron/reminders",
    {
      method: "GET",
      headers: {
        Authorization: `Bearer ${secret}`,
      },
    }
  );

  const result = await response.text();

  console.log("Reminder cron result:", result);

  if (!response.ok) {
    throw new Error(`Reminder request failed: ${response.status}`);
  }
};

export const config = {
  schedule: "* * * * *",
};
