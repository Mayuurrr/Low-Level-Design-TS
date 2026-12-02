interface User {
  readonly name: string;
  readonly email?: string;
  readonly phone?: string;
  readonly deviceToken?: string;
}

interface NotificationPayload {
  subject?: string;
  message: string;
}

interface NotificationChannel {
  send(user: User, notification: NotificationPayload): Promise<void>;
}

class EmailChannel implements NotificationChannel {
  async send(user: User, notification: NotificationPayload): Promise<void> {
    if (!user.email) {
      throw new Error("User does not have an email address");
    }

    const subject = notification.subject;
    const htmlBody = `<h1>Hello ${user.name}</h1><p>${notification.message}</p>`;

    console.log(subject, user.email, htmlBody);
  }
}

class SmsChannel implements NotificationChannel {
  async send(user: User, notification: NotificationPayload): Promise<void> {
    if (!user.phone) {
      throw new Error("User does not have a phone number");
    }

    console.log(notification.message.slice(0, 160), user.phone);
  }
}

class PushChannel implements NotificationChannel {
  async send(user: User, notification: NotificationPayload): Promise<void> {
    if (!user.deviceToken) {
      throw new Error("User does not have a device token");
    }

    console.log(notification.message, user.deviceToken);
  }
}

const user: User = {
  name: "Pooja",
  email: "pooja@gmail.com",
  phone: "9876543210",
  deviceToken: "abc123"
};

const channels: NotificationChannel[] = [
  new EmailChannel(),
  new SmsChannel(),
  new PushChannel()
];

async function notifyOrderShipped(channel: NotificationChannel, user: User,orderId: string): Promise<void> {
  const notification: NotificationPayload = {
    subject: `Order ${orderId} Shipped`,
    message: `Hi ${user.name}, your order ${orderId} has been shipped!`
  };

  await channel.send(user, notification);
}

async function main(): Promise<void> {
  for (const channel of channels) {
    try {
      await notifyOrderShipped(channel, user, "ORD101");
    } catch (error) {
      console.error("NotificationPayload failed:", error);
    }
  }
}

main();
