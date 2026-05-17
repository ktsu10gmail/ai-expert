class ExpertData {
  static async fetch() {
    const res = await fetch('/api/experts/');
    if (!res.ok) throw new Error('Failed to fetch experts');
    return res.json();
  }
}

export default ExpertData;
