import {
    useCallback,
    useEffect,
    useState,
} from 'react';
import {
    CheckLineIcon,
    CopyLineIcon,
} from '@ifrc-go/icons';
import { Button } from '@ifrc-go/ui';
import { _cs } from '@togglecorp/fujs';

import useAlert from '#hooks/useAlert';

import styles from './styles.module.css';

const COPIED_FEEDBACK_DURATION = 2000;

interface Props {
    className?: string;
    url: string;
}

function CopyLinkButton(props: Props) {
    const {
        className,
        url,
    } = props;

    const alert = useAlert();
    const [copied, setCopied] = useState(false);

    useEffect(() => {
        if (!copied) {
            return undefined;
        }
        const timeout = window.setTimeout(() => setCopied(false), COPIED_FEEDBACK_DURATION);
        return () => window.clearTimeout(timeout);
    }, [copied]);

    const handleClick = useCallback(async () => {
        try {
            await navigator.clipboard.writeText(url);
            setCopied(true);
        } catch {
            alert.show('Could not copy link', { variant: 'danger' });
        }
    }, [url, alert]);

    const label = copied ? 'Link copied' : 'Copy link';

    return (
        <Button
            name="copyLink"
            title={label}
            aria-label={label}
            styleVariant="action"
            colorVariant="text"
            onClick={handleClick}
            className={_cs(styles.copyLinkButton, copied && styles.copied, className)}
        >
            {copied ? <CheckLineIcon /> : <CopyLineIcon />}
        </Button>
    );
}

export default CopyLinkButton;
