/** Menu picture: the house chasing the kid. Same palette as the in-game art. */
export default function Hero({ className = '' }: { className?: string }) {
    return (
        <svg viewBox="0 0 360 220" className={className} role="img" aria-label="An angry house chasing a kid with a shovel">
            <ellipse cx="180" cy="196" rx="176" ry="20" fill="#ffffff" />
            <ellipse cx="108" cy="196" rx="84" ry="10" fill="#b5cde3" />
            <g stroke="#17223b" strokeWidth="5" strokeLinejoin="round" strokeLinecap="round">
                <g className="anim-stomp">
                    <path d="M64 168L56 192L80 192M140 168L146 192L170 190" fill="none" strokeWidth="9" />
                    <rect x="132" y="22" width="22" height="36" fill="#9b5a45" />
                    <path d="M36 82L180 82L176 172L42 172Z" fill="#f3c55b" />
                    <path d="M18 84L54 34L164 34L198 84Z" fill="#e0604f" />
                    <path d="M46 46L54 34L164 34L173 47C160 60 150 45 136 53C120 62 112 46 96 54C78 62 66 48 46 46Z" fill="#ffffff" />
                    <circle cx="80" cy="104" r="17" fill="#ffffff" />
                    <circle cx="138" cy="104" r="17" fill="#ffffff" />
                    <path d="M58 84L94 96M160 84L124 96" fill="none" strokeWidth="7" />
                    <circle cx="86" cy="107" r="5" fill="#17223b" />
                    <circle cx="144" cy="107" r="5" fill="#17223b" />
                    <path d="M62 132L158 132L150 164L70 164Z" fill="#7b2436" />
                    <path d="M62 132L74 146L86 132L98 146L110 132L122 146L134 132L146 146L158 132Z" fill="#ffffff" strokeWidth="3" />
                </g>
                <g className="anim-run">
                    <path d="M274 166L258 184L246 180M286 166L304 178L302 190" fill="none" strokeWidth="9" />
                    <path d="M262 130L298 130L302 168L260 168Z" fill="#3e7bd6" />
                    <path d="M296 140L326 128" fill="none" strokeWidth="14" />
                    <path d="M296 140L326 128" fill="none" stroke="#3e7bd6" strokeWidth="6" />
                    <path d="M312 148L338 92" fill="none" strokeWidth="9" />
                    <path d="M312 148L338 92" fill="none" stroke="#a86b3c" strokeWidth="3" />
                    <path d="M326 92L350 100L352 72C344 62 334 62 330 70Z" fill="#c9d8ea" />
                    <circle cx="282" cy="108" r="24" fill="#ffd9b8" />
                    <path d="M256 104C256 76 308 76 308 104Z" fill="#ff6b6b" />
                    <path d="M254 104L310 104" fill="none" strokeWidth="13" />
                    <path d="M254 104L310 104" fill="none" stroke="#ffffff" strokeWidth="5" />
                    <circle cx="282" cy="76" r="8" fill="#ffffff" />
                    <circle cx="292" cy="116" r="2" fill="#17223b" />
                    <ellipse cx="298" cy="125" rx="3" ry="4" fill="#7b2436" strokeWidth="2" />
                    <path d="M260 128L232 122L240 134L264 138Z" fill="#ffb23e" strokeWidth="4" />
                </g>
            </g>
        </svg>
    );
}
