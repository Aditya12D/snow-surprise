/** One of the hand-drawn icons (game/icons.ts). Size it with a class. */
import { iconSvg, type IconName } from '../game/icons.ts';

export default function Icon({ name, className = 'h-6 w-6' }: { name: IconName | (string & {}); className?: string }) {
    return (
        <span
            aria-hidden="true"
            className={`inline-block shrink-0 [&>svg]:block [&>svg]:h-full [&>svg]:w-full ${className}`}
            dangerouslySetInnerHTML={{ __html: iconSvg(name) }}
        />
    );
}
