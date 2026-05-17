class ChatService {
  static async fetchHistory(id) {
    const res = await fetch(`/api/chat/history/${id}`);
    if (!res.ok) throw new Error('Failed to fetch history');
    return res.json();
  }
}

export default ChatService;
