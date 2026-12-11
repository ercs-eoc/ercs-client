import {
    useCallback,
    useEffect,
    useMemo,
    useState,
} from 'react';
import {
    Button,
    Container,
    DateInput,
    Description,
    NumberOutput,
    Pager,
    SelectInput,
    Table,
} from '@ifrc-go/ui';
import {
    createDateColumn,
    createElementColumn,
    createNumberColumn,
    createStringColumn,
    resolveToComponent,
} from '@ifrc-go/ui/utils';
import {
    isDefined,
    listToMap,
} from '@togglecorp/fujs';
import { gql } from 'urql';

import ExportButton from '#components/ExportButton';
import RegionSelectInput from '#components/RegionSelectInput';
import {
    type KoboEmergenciesQuery,
    type KoboEmergenciesQueryVariables,
    type KoboHazardsQuery,
    useKoboEmergenciesQuery,
    useKoboHazardsQuery,
} from '#generated/types/graphql';
import useAlert from '#hooks/useAlert';
import useFilterState from '#hooks/useFilterState';
import useGraphQLToCSV from '#hooks/useGraphqlToCsv';
import useUserRegionId from '#hooks/useUserRegionId';
import { labelSelector } from '#utils/utils';
import EmergencyDetailModal from '#views/Home/EmergencyDetailModal';

import styles from './styles.module.css';

const KOBO_EMERGENCIES_QUERY = gql`
    query KoboEmergencies(
        $pagination: OffsetPaginationInput,
        $filters: KoboEmergencyFilter,
    ) {
        koboEmergencies(
            pagination: $pagination,
            filters: $filters,
            ordering: [{ submissionTime: DESC }],
        ) {
            totalCount
            results {
                id
                koboId
                emergencyCode
                title
                hazard
                alertType
                region
                startDate
                peopleAffected
                peopleDisplaced
                submissionTime
                latitude
                longitude
            }
        }
    }
`;

type KoboHazard = KoboHazardsQuery['koboHazards'][number];
const hazardKeySelector = (item: KoboHazard) => item.code;

type KoboEmergency = NonNullable<
    KoboEmergenciesQuery['koboEmergencies']['results']
>[number];

const koboEmergencyKeySelector = (item: KoboEmergency) => item.id;

interface AlertNameButtonProps {
    id: string;
    title: string;
    onClick: (id: string) => void;
}

function AlertNameButton(props: AlertNameButtonProps) {
    const { id, title, onClick } = props;
    return (
        <Button
            name={id}
            onClick={onClick}
            styleVariant="transparent"
            className={styles.alertName}
        >
            {title}
        </Button>
    );
}

function FieldAlerts() {
    const alert = useAlert();

    const {
        page,
        setPage,
        limit,
        offset,
        rawFilter,
        filter,
        filtered,
        rawFiltered,
        setFilterField,
        resetFilter,
    } = useFilterState<{
        region?: string,
        hazard?: string,
        startDateGte?: string,
        startDateLte?: string,
    }>({
        filter: {},
        pageSize: 10,
    });

    const [{ data: hazardsData, fetching: hazardsFetching }] = useKoboHazardsQuery();
    const hazardLabelByCode = useMemo(
        () => listToMap(
            hazardsData?.koboHazards ?? [],
            hazardKeySelector,
            (item) => item.label,
        ),
        [hazardsData],
    );

    const userRegionId = useUserRegionId();
    const regionId = userRegionId ?? filter.region;

    const filters = useMemo(
        () => ({
            regions: isDefined(regionId) ? [regionId] : undefined,
            hazards: isDefined(filter.hazard) ? [filter.hazard] : undefined,
            startDateGte: filter.startDateGte,
            startDateLte: filter.startDateLte,
        }),
        [filter, regionId],
    );

    const [activeAlertId, setActiveAlertId] = useState<string | undefined>();

    const handleModalClose = useCallback(() => {
        setActiveAlertId(undefined);
    }, []);

    const [{ data, fetching }] = useKoboEmergenciesQuery({
        variables: {
            pagination: { limit, offset },
            filters,
        },
    });
    const emergencies = data?.koboEmergencies.results;
    const count = data?.koboEmergencies.totalCount ?? 0;

    const {
        pending: exportPending,
        progress: exportProgress,
        error: exportError,
        trigger: triggerExport,
    } = useGraphQLToCSV<KoboEmergenciesQuery, KoboEmergenciesQueryVariables>({
        query: KOBO_EMERGENCIES_QUERY,
        filename: 'ercs-field-alerts.csv',
        fieldName: 'koboEmergencies',
        transform: (responseData) => (
            responseData.koboEmergencies.results ?? []
        ).map((item) => ({
            'Start Date': item.startDate,
            'Emergency Code': item.emergencyCode,
            'Disaster Type': item.hazard,
            Region: item.region,
            'Alert Type': item.alertType,
            '# Affected': item.peopleAffected,
            '# Displaced': item.peopleDisplaced,
        })),
    });

    const handleExportClick = useCallback(() => {
        triggerExport({ filters });
    }, [triggerExport, filters]);

    useEffect(
        () => {
            if (isDefined(exportError)) {
                alert.show(
                    'Failed to generate export.',
                    { variant: 'danger' },
                );
            }
        },
        [exportError, alert],
    );

    const columns = [
        createDateColumn<KoboEmergency, string>(
            'startDate',
            'Start Date',
            (item) => item.startDate,
            { columnClassName: styles.createdAt },
        ),
        createElementColumn<KoboEmergency, string, AlertNameButtonProps>(
            'title',
            'Name',
            AlertNameButton,
            (_, item) => ({
                id: item.id,
                title: item.title,
                onClick: setActiveAlertId,
            }),
        ),
        createStringColumn<KoboEmergency, string>(
            'emergencyCode',
            'Emergency Code',
            (item) => item.emergencyCode,
        ),
        createStringColumn<KoboEmergency, string>(
            'hazard',
            'Disaster Type',
            (item) => (
                isDefined(item.hazard)
                    ? (hazardLabelByCode[item.hazard] ?? item.hazard)
                    : undefined
            ),
        ),
        createStringColumn<KoboEmergency, string>(
            'region',
            'Region',
            (item) => item.region,
        ),
        createNumberColumn<KoboEmergency, string>(
            'peopleAffected',
            '# Affected',
            (item) => item.peopleAffected,
        ),
        createNumberColumn<KoboEmergency, string>(
            'peopleDisplaced',
            '# Displaced',
            (item) => item.peopleDisplaced,
        ),
    ];

    const heading = resolveToComponent(
        'ERCS Field Alerts ({numAlerts})',
        { numAlerts: <NumberOutput value={count} /> },
    );

    return (
        <>
            <Container
                heading={heading}
                withHeaderBorder
                headerDescription={(
                    <Description withLightText>
                        Emergency alerts reported by ERCS regional branches,
                        sourced from Kobo. Shown on the Active Operations map above.
                    </Description>
                )}
                filters={(
                    <>
                        <DateInput
                            name="startDateGte"
                            label="Start Date"
                            onChange={setFilterField}
                            value={rawFilter.startDateGte}
                            max={rawFilter.startDateLte}
                        />
                        <DateInput
                            name="startDateLte"
                            label="End Date"
                            onChange={setFilterField}
                            value={rawFilter.startDateLte}
                            min={rawFilter.startDateGte}
                        />
                        <RegionSelectInput
                            name="region"
                            label="Region"
                            placeholder="All Regions"
                            value={rawFilter.region}
                            onChange={setFilterField}
                        />
                        <SelectInput
                            name="hazard"
                            label="Disaster Type"
                            placeholder="All Disaster Types"
                            options={hazardsData?.koboHazards}
                            keySelector={hazardKeySelector}
                            labelSelector={labelSelector}
                            value={rawFilter.hazard}
                            onChange={setFilterField}
                            optionsPending={hazardsFetching}
                        />
                        <div className={styles.filterActions}>
                            <Button
                                name={undefined}
                                onClick={resetFilter}
                                disabled={!rawFiltered}
                                styleVariant="outline"
                                colorVariant="primary"
                            >
                                Clear filters
                            </Button>
                            <ExportButton
                                onClick={handleExportClick}
                                progress={exportProgress}
                                pendingExport={exportPending}
                                totalCount={count}
                            />
                        </div>
                    </>
                )}
                footerActions={(
                    <Pager
                        activePage={page}
                        itemsCount={count}
                        maxItemsPerPage={limit}
                        onActivePageChange={setPage}
                    />
                )}
            >
                <Table
                    pending={fetching}
                    className={styles.table}
                    columns={columns}
                    keySelector={koboEmergencyKeySelector}
                    data={emergencies}
                    filtered={filtered}
                />
            </Container>
            {isDefined(activeAlertId) && (
                <EmergencyDetailModal
                    id={activeAlertId}
                    onClose={handleModalClose}
                />
            )}
        </>
    );
}

export default FieldAlerts;
