import { useEffect, useRef } from "react";

export function useTabNotification(userName, chatMessages) {
  const originalTitle = useRef(document.title);
  const intervalId = useRef(null);

  useEffect(() => {
    if (!userName || !chatMessages || chatMessages.length === 0) return;

    const latestMessage = chatMessages[chatMessages.length - 1];
    // Check if the message is from someone else and contains @username
    if (
      latestMessage.sender !== userName &&
      latestMessage.text &&
      latestMessage.text.toLowerCase().includes(`@${userName.toLowerCase()}`)
    ) {
      if (document.hidden) {
        // Start flashing if not already flashing
        if (!intervalId.current) {
          let flash = false;
          intervalId.current = setInterval(() => {
            document.title = flash
              ? `💬 ${latestMessage.sender} mentioned you!`
              : originalTitle.current;
            flash = !flash;
          }, 1000);
        }
      }
    }
  }, [chatMessages, userName]);

  useEffect(() => {
    const handleVisibilityChange = () => {
      if (!document.hidden) {
        if (intervalId.current) {
          clearInterval(intervalId.current);
          intervalId.current = null;
        }
        document.title = originalTitle.current;
      } else {
        // Track the current title when going hidden in case it changed
        originalTitle.current = document.title;
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      if (intervalId.current) {
        clearInterval(intervalId.current);
      }
    };
  }, []);
}
