import messaging from "../config/firebaseAdmin.js"; 

export const sendPushNotification = async (token, title, body) => {

  if (!token) {
    console.error("FCM Error: Token is required");
    return null;
  }

  const message = {
    token,
    notification: {
      title: String(title),
      body: String(body),
    },
    data: {
      title: String(title),
      body: String(body),
      link: process.env.CLIENT_URL || "http://localhost:3000/",
    },
    android: {
      priority: "high", 
      notification: {
        sound: "default", 
      },
    },
    apns: {
      payload: {
        aps: {
          sound: "default", 
        },
      },
    },
    webpush: {
      headers: {
        Urgency: "high",
      },
      notification: {
        title: String(title),
        body: String(body),
        icon: "/logo192.png",
        badge: "/logo192.png",
      },
      fcmOptions: {
        link: process.env.CLIENT_URL || "http://localhost:3000/",
      },
    },
  };

  try {
    
    const response = await messaging.send(message);
    console.log("FCM Message Sent:", response);
    return response;
  } catch (error) {
    console.error("Firebase Error:", error);
    throw error;
  }
};
