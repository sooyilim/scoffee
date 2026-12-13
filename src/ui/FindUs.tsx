import { useId, useRef } from 'react';
import type { MouseEvent, PointerEvent } from 'react';
import { SHOP } from '../config/shop';
import { whatsappLink } from '../lib/order';
import { PlaceholderStamp } from './PlaceholderStamp';

const NEW_TAB_HINT = ' (opens in a new tab)';

/**
 * A corner button that opens a small parchment panel with the shop's details:
 * Instagram, WhatsApp, address, hours and the minimum-order note. The panel is
 * a native modal <dialog>: Escape closes it (the experience ignores Escape while
 * a dialog is open), so does a click on the backdrop, and focus returns to the
 * button afterwards.
 */
export function FindUs() {
    const triggerRef = useRef<HTMLButtonElement>(null);
    const dialogRef = useRef<HTMLDialogElement>(null);
    const pressBeganOnBackdrop = useRef(false);
    const titleId = useId();

    function openPanel(): void {
        const dialog = dialogRef.current;

        if (dialog && !dialog.open) {
            dialog.showModal();
        }
    }

    function closePanel(): void {
        dialogRef.current?.close();
    }

    /** The dialog has no padding, so a press that targets the dialog itself landed on the backdrop. */
    function rememberWherePressBegan(event: PointerEvent<HTMLDialogElement>): void {
        pressBeganOnBackdrop.current = event.target === event.currentTarget;
    }

    /** Closes only when the press began and ended on the backdrop, so selecting text never dismisses it. */
    function closeOnBackdropClick(event: MouseEvent<HTMLDialogElement>): void {
        if (pressBeganOnBackdrop.current && event.target === event.currentTarget) {
            closePanel();
        }

        pressBeganOnBackdrop.current = false;
    }

    function returnFocusToTrigger(): void {
        triggerRef.current?.focus();
    }

    return (
        <>
            <button ref={triggerRef} type="button" className="find-us ui-glass" aria-haspopup="dialog" onClick={openPanel}>
                Find us
            </button>

            <dialog
                ref={dialogRef}
                className="find-us-panel"
                aria-labelledby={titleId}
                closedby="any"
                onPointerDown={rememberWherePressBegan}
                onClick={closeOnBackdropClick}
                onClose={returnFocusToTrigger}
            >
                <div className="find-us-panel__sheet">
                    <div className="find-us-panel__head">
                        <h2 id={titleId} className="find-us-panel__title">
                            Find us
                        </h2>
                        <button type="button" className="find-us-panel__close" onClick={closePanel}>
                            Close
                        </button>
                    </div>

                    <dl className="find-us-panel__details">
                        <div className="find-us-panel__row">
                            <dt>Instagram</dt>
                            <dd>
                                <a className="find-us-panel__link" href={SHOP.instagram.url} target="_blank" rel="noopener">
                                    {SHOP.instagram.handle}
                                    <span className="ui-visually-hidden">{NEW_TAB_HINT}</span>
                                </a>
                            </dd>
                        </div>
                        <div className="find-us-panel__row">
                            <dt>WhatsApp</dt>
                            <dd>
                                {SHOP.whatsapp ? (
                                    <a className="find-us-panel__link" href={whatsappLink(SHOP.whatsapp.number)} target="_blank" rel="noopener">
                                        {SHOP.whatsapp.label}
                                        <span className="ui-visually-hidden">{NEW_TAB_HINT}</span>
                                    </a>
                                ) : (
                                    <ToBeConfirmed what="WhatsApp" />
                                )}
                            </dd>
                        </div>
                        <div className="find-us-panel__row">
                            <dt>Address</dt>
                            <dd>{SHOP.address ? <span className="find-us-panel__text">{SHOP.address}</span> : <ToBeConfirmed what="address" />}</dd>
                        </div>
                        <div className="find-us-panel__row">
                            <dt>Opening hours</dt>
                            <dd>{SHOP.hours ? <span className="find-us-panel__text">{SHOP.hours}</span> : <ToBeConfirmed what="opening hours" />}</dd>
                        </div>
                    </dl>

                    <p className="find-us-panel__note">{SHOP.minimumOrderNote}</p>
                </div>
            </dialog>
        </>
    );
}

/** A detail the owner has yet to confirm: muted text and a placeholder stamp. */
function ToBeConfirmed({ what }: { what: string }) {
    return (
        <span className="find-us-panel__pending">
            <span className="find-us-panel__pending-text">To be confirmed</span>
            <PlaceholderStamp label={what} />
        </span>
    );
}
