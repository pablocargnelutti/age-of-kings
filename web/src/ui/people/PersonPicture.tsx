const HAIR = ['#3b2a20', '#6b4423', '#a5672f', '#d9a441', '#8c3b22', '#7d7f86'];
const SKIN = ['#f0c7a0', '#dda577', '#b97f52', '#8a5a3a'];
const CLOTHES = ['#b8483b', '#3f7fae', '#5b8f45', '#c98a2b', '#7a5a9c', '#3f8f8a'];

/** A simple face. The same person always has the same one, because it comes from their id. */
export function PersonPicture({ id }: { id: string }) {
  const pick = (colors: string[], salt: number) => {
    let sum = salt;
    for (const letter of id) sum = (sum * 31 + letter.charCodeAt(0)) >>> 0;
    // The high bits change more between ids that are alike.
    return colors[(sum >>> 8) % colors.length];
  };
  const hair = pick(HAIR, 1);
  const skin = pick(SKIN, 2);
  return (
    <svg className="person-picture" viewBox="0 0 48 48" aria-hidden="true">
      <path fill={pick(CLOTHES, 3)} d="M6 48c0-9 7-14 18-14s18 5 18 14z" />
      <path fill={skin} d="M20 28h8v8c-2 3-6 3-8 0z" />
      <circle cx="24" cy="21" r="10" fill={skin} />
      <path fill={hair} d="M13 21c-1-9 4-14 11-14s12 5 11 14c-2-5-5-7-8-8-4 3-9 3-11 3-1 1-2 3-3 5z" />
      <circle cx="20" cy="22" r="1.4" fill="#2a211c" />
      <circle cx="28" cy="22" r="1.4" fill="#2a211c" />
    </svg>
  );
}
