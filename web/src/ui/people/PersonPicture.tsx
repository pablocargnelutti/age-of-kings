const HAIR = ['#3b2a20', '#6b4423', '#a5672f', '#d9a441', '#8c3b22', '#7d7f86'];
const SKIN = ['#f0c7a0', '#dda577', '#b97f52', '#8a5a3a'];
const CLOTHES = ['#b8483b', '#3f7fae', '#5b8f45', '#c98a2b', '#7a5a9c', '#3f8f8a'];

/** A simple face. The same person always has the same one, because it comes from their id. */
export function PersonPicture({ id }: { id: string }) {
  const pick = <T,>(options: T[], salt: number): T => {
    let sum = salt;
    for (const letter of id) sum = (sum * 31 + letter.charCodeAt(0)) >>> 0;
    // The high bits change more between ids that are alike.
    return options[(sum >>> 8) % options.length]!;
  };
  const hair = pick(HAIR, 1);
  const skin = pick(SKIN, 2);
  return (
    <svg className="person-picture" viewBox="0 0 48 48" aria-hidden="true">
      {pick([true, false], 4) && <path fill={hair} d="M11 20c0-9 5-15 13-15s13 6 13 15v15H11z" />}
      <path fill={pick(CLOTHES, 3)} d="M5 48c0-9 7-13 19-13s19 4 19 13z" />
      <path fill={skin} d="M19.5 28h9v8c-2.5 3-6.5 3-9 0z" />
      <path fill="#0002" d="M19.5 31c3 2.5 6 2.5 9 0v2c-3 2.5-6 2.5-9 0z" />
      <ellipse cx="24" cy="21.5" rx="9.5" ry="10.5" fill={skin} />
      <path fill="none" stroke="#a65a4a" strokeWidth="1.4" strokeLinecap="round" d="M21 27.5c2 1.5 4 1.5 6 0" />
      <path
        fill={hair}
        d="M13.5 21C12 11 17 6 24 6s12 5 10.5 15c-1.5-4-4-6-7-7.5-4 2-8 2-10.5 1.5-1.5 1.5-2.5 3-3.5 6z"
      />
      <circle cx="20" cy="21.5" r="1.4" fill="#2a211c" />
      <circle cx="28" cy="21.5" r="1.4" fill="#2a211c" />
    </svg>
  );
}
