import type { Ref } from 'react';
import type { StillBox } from '../config/flavours';
import { Beacon } from './Beacon';

/** Contains the visible label, so speech input can say what it sees. */
const ACCESSIBLE_NAME = 'Open the door and walk in';
const VISIBLE_LABEL = 'Open the door';

export interface DoorCueProps {
    /** The door on the exterior still. The parent is a box the size of the rendered still. */
    box: StillBox;
    /** True once TIMINGS.doorCueDelay has passed: the door starts to glow. */
    cueVisible: boolean;
    disabled: boolean;
    onOpen: () => void;
    ref?: Ref<HTMLButtonElement>;
}

/**
 * The storefront door as a real button laid over the still. Once the cue is due,
 * a beacon pulses on the handle and a small label invites the click; hovering or
 * focusing the door also warms the light around it and shows the label.
 */
export function DoorCue({ box, cueVisible, disabled, onOpen, ref }: DoorCueProps) {
    return (
        <button
            ref={ref}
            type="button"
            className={cueVisible ? 'door-cue door-cue--glowing' : 'door-cue'}
            style={{ left: `${box.x * 100}%`, top: `${box.y * 100}%`, width: `${box.width * 100}%`, height: `${box.height * 100}%` }}
            disabled={disabled}
            aria-label={ACCESSIBLE_NAME}
            onClick={onOpen}
        >
            <span className="door-cue__glow" aria-hidden="true" />
            <Beacon />
            <span className="door-cue__label" aria-hidden="true">
                {VISIBLE_LABEL}
            </span>
        </button>
    );
}
