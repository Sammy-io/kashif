import photo from '../assets/amman.webp';

/**
 * Amman at dusk, from the photo in the team's design reference. Its inner side already fades into #04202c,
 * so text can sit there. Replace src/assets/amman.webp to use a higher-resolution original.
 */
export function AmmanScene({ beside }: { beside?: 'text' | 'card' }) {
  return (
    <div className="absolute inset-0 overflow-hidden bg-[#04202c] rtl:-scale-x-100" aria-hidden>
      {beside === 'card' ? (
        <>
          <img src={photo} alt="" className="absolute inset-0 lg:inset-y-0 lg:left-auto h-full w-full lg:w-[max(790px,46vw)] max-w-none object-cover object-[100%_40%] lg:right-[var(--edge)] lg:[mask-image:linear-gradient(to_left,transparent,#000_15%)]" style={{ ['--edge' as string]: EDGE }} />
          <div className="absolute inset-0 bg-[#04202c]/60 lg:bg-transparent lg:bg-gradient-to-r lg:from-[#04202c]/80 lg:from-25% lg:to-transparent lg:to-50%" />
        </>
      ) : (
        <>
          <img src={photo} alt="" className="absolute inset-y-0 right-0 h-full w-full lg:w-[62%] lg:max-w-[880px] object-cover object-[80%_35%]" />
          <div className="absolute inset-0 bg-[#04202c]/75 lg:hidden" />
        </>
      )}
    </div>
  );
}
/** Distance from the outer side of the page to just inside the sign-in card. */
const EDGE = 'calc(max(0px, (100vw - 1360px) / 2) + 440px)';
