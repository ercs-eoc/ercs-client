import {
    useCallback,
    useRef,
    useState,
} from 'react';
import {
    AlarmWarningLineIcon,
    AlertLineIcon,
    HeartAddLineIcon,
    PencilLineIcon,
    ShieldUserLineIcon,
} from '@ifrc-go/icons';
import {
    Button,
    Container,
    DateInput,
    Description,
    DropdownMenu,
    ListView,
} from '@ifrc-go/ui';
import { isDefined } from '@togglecorp/fujs';
import { gql } from 'urql';

import KeyCard from '#components/KeyCard';
import { useKoboStatsQuery } from '#generated/types/graphql';

import styles from './styles.module.css';

// eslint-disable-next-line @typescript-eslint/no-unused-vars
const KOBO_STATS_QUERY = gql`
    query KoboStats($startDate: Date, $endDate: Date) {
        koboStats(startDate: $startDate, endDate: $endDate) {
            alert {
                totalEmergencies
                peopleAffected
                source {
                    formLabel
                    assetUid
                    lastFetchedAt
                    confirmedRecords
                }
            }
            rapidNeeds {
                peopleInNeed
            }
            field {
                peopleReached
            }
        }
    }
`;

interface DateFilter {
    startDate?: string;
    endDate?: string;
}

// Mirrors STATS_WINDOW (180 days) in backend/apps/kobo/stats.py, used when no date is set
const DEFAULT_WINDOW_LABEL = 'Last 6 months';

function formatDate(value: string) {
    return new Date(value).toLocaleDateString(undefined, {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
    });
}

function getWindowLabel({ startDate, endDate }: DateFilter) {
    if (isDefined(startDate) && isDefined(endDate)) {
        return `${formatDate(startDate)} – ${formatDate(endDate)}`;
    }
    if (isDefined(startDate)) {
        return `Since ${formatDate(startDate)}`;
    }
    if (isDefined(endDate)) {
        return `Until ${formatDate(endDate)}`;
    }
    return DEFAULT_WINDOW_LABEL;
}

interface Props {
    withEmergencies?: boolean;
}

interface DateFilterPanelProps {
    value: DateFilter;
    onApply: (value: DateFilter) => void;
}

function DateFilterPanel(props: DateFilterPanelProps) {
    const {
        value,
        onApply,
    } = props;

    const [draft, setDraft] = useState<DateFilter>(value);

    const handleDateChange = useCallback(
        (newValue: string | undefined, name: keyof DateFilter) => {
            setDraft((prevDraft) => ({ ...prevDraft, [name]: newValue || undefined }));
        },
        [],
    );

    const isFiltered = isDefined(value.startDate) || isDefined(value.endDate);

    return (
        <Container
            heading="Filter by date"
            withHeaderBorder
            withFooterBorder
            headingLevel={4}
            withoutWrapInFooter
            withPadding
            spacing="xs"
            footerActions={(
                <>
                    <Button
                        name={{}}
                        onClick={onApply}
                        disabled={!isFiltered}
                        styleVariant="transparent"
                    >
                        Clear
                    </Button>
                    <Button
                        name={draft}
                        onClick={onApply}
                        styleVariant="filled"
                    >
                        Apply
                    </Button>
                </>
            )}
        >
            <ListView
                layout="block"
                spacing="sm"
            >
                <DateInput
                    name="startDate"
                    label="From"
                    value={draft.startDate}
                    max={draft.endDate}
                    onChange={handleDateChange}
                />
                <DateInput
                    name="endDate"
                    label="To"
                    value={draft.endDate}
                    min={draft.startDate}
                    onChange={handleDateChange}
                />
            </ListView>
        </Container>
    );
}

function KoboKeyFigures(props: Props) {
    const { withEmergencies } = props;

    const [dateFilter, setDateFilter] = useState<DateFilter>({});
    const dropdownRef = useRef<{
        setShowDropdown: React.Dispatch<React.SetStateAction<boolean>>;
    } | null>(null);

    const [{ data }] = useKoboStatsQuery({
        variables: {
            startDate: dateFilter.startDate,
            endDate: dateFilter.endDate,
        },
    });
    const koboStats = data?.koboStats;

    const handleApply = useCallback((value: DateFilter) => {
        setDateFilter(value);
        dropdownRef.current?.setShowDropdown(false);
    }, []);

    const lastFetchedAt = koboStats?.alert.source.lastFetchedAt;
    const statsMeta = [
        lastFetchedAt ? `Updated ${formatDate(lastFetchedAt)}` : undefined,
        getWindowLabel(dateFilter),
    ].filter(isDefined).join(' · ');

    return (
        <Container
            headerActions={(
                <ListView
                    spacing="3xs"
                    withCenteredContents
                >
                    <Description
                        textSize="sm"
                        withLightText
                    >
                        {statsMeta}
                    </Description>
                    <DropdownMenu
                        componentRef={dropdownRef}
                        className={styles.dateRangeButton}
                        label={(
                            <PencilLineIcon
                                className={styles.editIcon}
                                title="Change date range"
                            />
                        )}
                        labelStyleVariant="transparent"
                        labelWithoutPadding
                        withoutDropdownIcon
                        persistent
                        preferredPopupWidth={22}
                    >
                        <DateFilterPanel
                            value={dateFilter}
                            onApply={handleApply}
                        />
                    </DropdownMenu>
                </ListView>
            )}
        >
            <ListView
                layout="grid"
                numPreferredGridColumns={withEmergencies ? 4 : 3}
            >
                {withEmergencies && (
                    <KeyCard
                        icon={<AlarmWarningLineIcon />}
                        value={koboStats?.alert.totalEmergencies}
                        valueType="number"
                        size="lg"
                        label="Emergencies"
                    />
                )}
                <KeyCard
                    icon={<AlertLineIcon />}
                    value={koboStats?.alert.peopleAffected}
                    valueType="number"
                    size="lg"
                    valueOptions={{ compact: true }}
                    label="Population Affected"
                />
                <KeyCard
                    icon={<ShieldUserLineIcon />}
                    value={koboStats?.rapidNeeds.peopleInNeed}
                    valueType="number"
                    size="lg"
                    valueOptions={{ compact: true }}
                    label="People in Need"
                />
                <KeyCard
                    icon={<HeartAddLineIcon />}
                    value={koboStats?.field.peopleReached}
                    valueType="number"
                    size="lg"
                    valueOptions={{ compact: true }}
                    label="People Reached"
                />
            </ListView>
        </Container>
    );
}

export default KoboKeyFigures;
