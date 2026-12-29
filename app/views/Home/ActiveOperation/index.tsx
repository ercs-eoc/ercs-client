import {
    useCallback,
    useMemo,
    useState,
} from 'react';
import {
    Button,
    Container,
    DateInput,
    LegendItem,
    ListView,
    Pager,
    RadioInput,
    SelectInput,
    Table,
    TextOutput,
} from '@ifrc-go/ui';
import { SortContext } from '@ifrc-go/ui/contexts';
import {
    createDateColumn,
    createProgressColumn,
    createStringColumn,
    getPercentage,
    hasSomeDefinedValue,
    resolveToComponent,
    sumSafe,
} from '@ifrc-go/ui/utils';
import {
    isDefined,
    isNotDefined,
    listToGroupList,
    listToMap,
    mapToMap,
    unique,
} from '@togglecorp/fujs';
import {
    MapBounds,
    MapLayer,
    MapSource,
} from '@togglecorp/re-map';
import type {
    CircleLayer,
    LngLatBoundsLike,
} from 'mapbox-gl';
import { gql } from 'urql';

import GlobalMap from '#components/GlobalMap';
import GoMapContainer from '#components/GoMapContainer';
import Link from '#components/Link';
import MapPopup from '#components/MapPopup';
import { goUrl } from '#config';
import type { GlobalEnums } from '#contexts/GoContext';
import {
    type KoboHazardsQuery,
    useKoboEmergenciesQuery,
    useKoboHazardsQuery,
} from '#generated/types/graphql';
import useFilterState from '#hooks/useFilterState';
import useGoContext from '#hooks/useGoContext';
import useInputState from '#hooks/useInputState';
import {
    COLOR_ORANGE,
    DURATION_MAP_ZOOM,
} from '#utils/constants';
import { getGeoJsonBounds } from '#utils/geo';
import {
    type GoApiResponse,
    type GoApiUrlQuery,
    useRequest,
} from '#utils/restRequest';
import {
    createAppealCodeColumn,
    createBudgetColumn,
    createDisasterTypeColumn,
    createEventColumn,
} from '#utils/tableHelpers';
import {
    APPEAL_TYPE_DREF,
    APPEAL_TYPE_EAP,
    APPEAL_TYPE_EMERGENCY,
    APPEAL_TYPE_MULTIPLE,
    appealTypeKeySelector,
    appealTypeLabelSelector,
    basePointLayerOptions,
    COLOR_DREF,
    COLOR_EAP,
    COLOR_EMERGENCY_APPEAL,
    COLOR_MULTIPLE_TYPES,
    optionKeySelector,
    optionLabelSelector,
    outerCircleLayerOptionsForFinancialRequirements,
    outerCircleLayerOptionsForPeopleTargeted,
    type ScaleOption,
} from '#utils/utils';
import EmergencyDetailModal from '#views/Home/EmergencyDetailModal';

type AppealTypeOption = NonNullable<GlobalEnums['api_appeal_type']>[number];

type AppealQueryParams = GoApiUrlQuery<'/api/v2/appeal/'>;
type AppealResponse = GoApiResponse<'/api/v2/appeal/'>;
type AppealListItem = NonNullable<AppealResponse['results']>[number];

const appealKeySelector = (option: AppealListItem) => option.id;

const sourceOptions: mapboxgl.GeoJSONSourceRaw = {
    type: 'geojson',
};

const now = new Date().toISOString();

// NOTE: The bbox from GO for Ethiopia is a rotated rectangle, so its extent is
// much larger than the country (it includes most of Kenya and South Sudan).
// We use the actual extent of Ethiopia so that the country fills the map.
const ETHIOPIA_BOUNDS: LngLatBoundsLike = [32.99, 3.4, 47.99, 14.89];
const MAP_PADDING = 24;

// NOTE: Same look as the appeal circles (and IFRC GO): a solid inner dot
// with a soft translucent halo of the same colour and no outlines.
// Alerts are drawn below the appeal circles, which are the main subject.
const alertPointHaloLayerOptions: Omit<CircleLayer, 'id'> = {
    type: 'circle',
    paint: {
        'circle-radius': [
            'interpolate',
            ['linear'],
            ['zoom'],
            5,
            8,
            9,
            10,
        ],
        'circle-color': COLOR_ORANGE,
        'circle-opacity': 0.3,
    },
};

const alertPointLayerOptions: Omit<CircleLayer, 'id'> = {
    type: 'circle',
    paint: {
        'circle-radius': [
            'interpolate',
            ['linear'],
            ['zoom'],
            5,
            3,
            9,
            4.5,
        ],
        'circle-color': COLOR_ORANGE,
        'circle-opacity': 0.8,
    },
};

// NOTE: Invisible, larger circle used only as the click target for alerts so
// that a near-miss on the small dot does not fall through to the country click
const alertPointHitAreaLayerOptions: Omit<CircleLayer, 'id'> = {
    type: 'circle',
    paint: {
        'circle-radius': [
            'interpolate',
            ['linear'],
            ['zoom'],
            5,
            10,
            9,
            12,
        ],
        'circle-color': COLOR_ORANGE,
        'circle-opacity': 0,
    },
};

interface AlertPointProperties {
    id: string;
    title: string;
    hazard: string;
    emergencyCode: string;
    region: string;
    peopleAffected: number;
    onsetDate: string;
}

// NOTE: The disaster type filter lists the hazards of the ERCS Kobo Emergency
// Alert form, mirrored by the backend on each Kobo sync. `goDisasterTypeId` is the
// matching GO disaster type (curated in the backend admin), used to filter GO appeals.
// eslint-disable-next-line @typescript-eslint/no-unused-vars
const KOBO_HAZARDS_QUERY = gql`
    query KoboHazards {
        koboHazards {
            code
            label
            goDisasterTypeId
        }
    }
`;

type DisasterTypeOption = KoboHazardsQuery['koboHazards'][number];

function disasterTypeKeySelector(option: DisasterTypeOption) {
    return option.code;
}
function disasterTypeLabelSelector(option: DisasterTypeOption) {
    return option.label;
}

function ActiveOperation() {
    const {
        countryResponse: countryData,
        countryId,
        globalEnums,
    } = useGoContext();
    const [scaleBy, setScaleBy] = useInputState<ScaleOption['value']>('peopleTargeted');
    const [presentationMode, setPresentationMode] = useState(false);
    const {
        filter,
        filtered,
        limit,
        page,
        rawFilter,
        setFilter,
        setFilterField,
        setPage,
        sortState,
        offset,
    } = useFilterState<{
        appeal?: AppealTypeOption['key'],
        district?: number[],
        disasterType?: DisasterTypeOption['code'],
        startDateAfter?: string,
        startDateBefore?: string,
    }>({
        filter: {},
        pageSize: 5,
    });

    const isFiltered = hasSomeDefinedValue(rawFilter);

    const [{ data: hazardsData }] = useKoboHazardsQuery();
    const disasterTypeOptions = hazardsData?.koboHazards;
    const disasterTypeOptionByCode = useMemo(
        () => listToMap(disasterTypeOptions ?? [], disasterTypeKeySelector),
        [disasterTypeOptions],
    );

    const selectedDisasterType = isDefined(filter.disasterType)
        ? disasterTypeOptionByCode[filter.disasterType]
        : undefined;
    // A Kobo hazard with no GO equivalent matches no GO appeal
    const skipAppeals = isDefined(selectedDisasterType)
        && isNotDefined(selectedDisasterType.goDisasterTypeId);

    const queryParams: AppealQueryParams = {
        atype: filter.appeal,
        dtype: selectedDisasterType?.goDisasterTypeId ?? undefined,
        district: hasSomeDefinedValue(filter.district) ? filter.district : undefined,
        end_date__gt: now,
        start_date__gte: filter.startDateAfter,
        start_date__lte: filter.startDateBefore,
        limit,
        offset,
        region: undefined,
        country: [countryId],
    };
    const [
        clickedPoint,
        setClickedPoint,
    ] = useState<{
        iso3: string,
        name: string,
        lngLat: mapboxgl.LngLatLike,
    } | undefined>();

    const {
        pending: appealsPending,
        response: rawAppealsResponse,
        error: appealsResponseError,
    } = useRequest({
        url: '/api/v2/appeal/',
        preserveResponse: true,
        skip: skipAppeals,
        query: queryParams,
    });
    const appealsResponse = skipAppeals ? undefined : rawAppealsResponse;

    // ERCS Kobo field alerts, plotted on the same map as the GO operations.
    const [{ data: alertsData }] = useKoboEmergenciesQuery({
        variables: { pagination: { limit: 1000, offset: 0 } },
    });
    const [clickedAlert, setClickedAlert] = useState<{
        properties: AlertPointProperties,
        lngLat: mapboxgl.LngLatLike,
    } | undefined>();
    const [activeAlertId, setActiveAlertId] = useState<string | undefined>();

    const alertPointFeatureCollection = useMemo<
        GeoJSON.FeatureCollection<GeoJSON.Point, AlertPointProperties>
    >(
        () => ({
            type: 'FeatureCollection' as const,
            features: (alertsData?.koboEmergencies.results ?? [])
                .map((item) => {
                    const { latitude, longitude } = item;
                    if (isNotDefined(latitude) || isNotDefined(longitude)) {
                        return undefined;
                    }
                    const alertDate = item.startDate ?? item.submissionTime?.slice(0, 10);
                    const hasDateFilter = isDefined(filter.startDateAfter)
                        || isDefined(filter.startDateBefore);
                    const isWithinDateRange = !hasDateFilter || (
                        isDefined(alertDate)
                        && (isNotDefined(filter.startDateAfter)
                            || alertDate >= filter.startDateAfter)
                        && (isNotDefined(filter.startDateBefore)
                            || alertDate <= filter.startDateBefore)
                    );
                    const matchesDisasterType = isNotDefined(selectedDisasterType)
                        || item.hazard === selectedDisasterType.code;

                    if (!isWithinDateRange || !matchesDisasterType) {
                        return undefined;
                    }
                    return {
                        type: 'Feature' as const,
                        geometry: {
                            type: 'Point' as const,
                            coordinates: [longitude, latitude],
                        },
                        properties: {
                            id: item.id,
                            title: item.title,
                            hazard: (item.hazard
                                ? disasterTypeOptionByCode[item.hazard]?.label
                                : undefined) ?? item.hazard ?? '',
                            emergencyCode: item.emergencyCode ?? '',
                            region: item.region ?? '',
                            peopleAffected: item.peopleAffected ?? 0,
                            onsetDate: item.startDate ?? '',
                        },
                    };
                })
                .filter(isDefined),
        }),
        [
            alertsData,
            filter.startDateAfter,
            filter.startDateBefore,
            selectedDisasterType,
            disasterTypeOptionByCode,
        ],
    );

    const handleAlertClick = useCallback(
        (feature: mapboxgl.MapboxGeoJSONFeature, lngLat: mapboxgl.LngLat) => {
            setClickedPoint(undefined);
            setClickedAlert({
                properties: feature.properties as AlertPointProperties,
                lngLat,
            });
            return true;
        },
        [],
    );

    const handleAlertPopupClose = useCallback(() => {
        setClickedAlert(undefined);
    }, []);

    const handleViewDetailsClick = useCallback((alertId: string) => {
        setActiveAlertId(alertId);
        setClickedAlert(undefined);
    }, []);

    const handleDetailModalClose = useCallback(() => {
        setActiveAlertId(undefined);
    }, []);

    const countryGroupedAppeal = listToGroupList(
        appealsResponse?.results ?? [],
        (appeal) => appeal.country.iso3 ?? '<no-key>',
    );

    const countryCentroidGeoJson = (): GeoJSON.FeatureCollection<GeoJSON.Geometry> => {
        const countryToOperationTypeMap = mapToMap(
            countryGroupedAppeal,
            (key) => key,
            (appealList) => {
                const uniqueAppealList = unique(
                    appealList.map((appeal) => appeal.atype),
                );

                const peopleTargeted = sumSafe(
                    appealList.map((appeal) => appeal.num_beneficiaries),
                );
                const financialRequirements = sumSafe(
                    appealList.map((appeal) => appeal.amount_requested),
                );

                if (uniqueAppealList.length > 1) {
                    return {
                        appealType: APPEAL_TYPE_MULTIPLE,
                        peopleTargeted,
                        financialRequirements,
                    };
                }

                return {
                    appealType: uniqueAppealList[0],
                    peopleTargeted,
                    financialRequirements,
                };
            },
        );

        const iso3 = countryData?.iso3;
        const operation = iso3 ? countryToOperationTypeMap[iso3] : undefined;

        return {
            type: 'FeatureCollection' as const,
            features: (countryData ? [countryData] : [])
                ?.map((country) => {
                    if (
                        (!country.independent)
                            || isNotDefined(country.centroid)
                            || isNotDefined(country.iso3)
                    ) {
                        return undefined;
                    }

                    if (isNotDefined(operation)) {
                        return undefined;
                    }

                    return {
                        type: 'Feature' as const,
                        geometry: country.centroid as {
                                type: 'Point',
                                coordinates: [number, number],
                            },
                        properties: {
                            id: country.iso3,
                            appealType: operation.appealType,
                            peopleTargeted: operation.peopleTargeted,
                            financialRequirements: operation.financialRequirements,
                        },
                    };
                }).filter(isDefined) ?? [],
        };
    };

    const scaleOptions: ScaleOption[] = ([
        { value: 'peopleTargeted', label: '# of people targeted' },
        { value: 'financialRequirements', label: 'IFRC financial requirements' },
    ]);

    const legendOptions = ([
        {
            value: APPEAL_TYPE_EMERGENCY,
            label: 'Emergency Appeal',
            color: COLOR_EMERGENCY_APPEAL,
        },
        {
            value: APPEAL_TYPE_DREF,
            label: 'DREF',
            color: COLOR_DREF,
        },
        {
            value: APPEAL_TYPE_EAP,
            label: 'Early Action Protocol Activation',
            color: COLOR_EAP,
        },
        {
            value: APPEAL_TYPE_MULTIPLE,
            label: 'Multiple Types',
            color: COLOR_MULTIPLE_TYPES,
        },
        {
            value: 'fieldAlert',
            label: 'ERCS Field Alert',
            color: COLOR_ORANGE,
        },
    ]);

    const countryBounds: LngLatBoundsLike | undefined = useMemo(
        () => {
            if (countryData?.iso3 === 'ETH') {
                return ETHIOPIA_BOUNDS;
            }
            return countryData?.bbox
                ? getGeoJsonBounds(countryData.bbox)
                : undefined;
        },
        [countryData],
    );
    const heading = resolveToComponent(
        'Active Operations Map ({numAppeals})',
        { numAppeals: appealsResponse?.count ?? 0 },
    );

    const popupDetails = clickedPoint
        ? countryGroupedAppeal[clickedPoint.iso3]
        : undefined;

    const handlePointClose = () => {
        setClickedPoint(undefined);
    };

    // NOTE: Only the operation circle at the country centroid opens the
    // country details (the country fill is not clickable)
    const handleOperationPointClick = (
        feature: mapboxgl.MapboxGeoJSONFeature,
        _: mapboxgl.LngLat,
        point: mapboxgl.Point,
        map: mapboxgl.Map,
    ) => {
        // NOTE: Let field alerts win where they overlap the operation circle
        const alertsAtPoint = map.queryRenderedFeatures(
            point,
            { layers: ['alert-point-hit-area'] },
        );
        if (alertsAtPoint.length > 0) {
            return false;
        }

        const iso3 = feature.properties?.id as string | undefined;
        if (isNotDefined(iso3) || feature.geometry.type !== 'Point') {
            return false;
        }

        setClickedAlert(undefined);
        setClickedPoint({
            iso3,
            name: countryData?.name ?? iso3,
            lngLat: feature.geometry.coordinates as [number, number],
        });

        return true;
    };

    const columns = [
        createDateColumn<AppealListItem, string>(
            'start_date',
            'Start Date',
            (item) => item.start_date,
            { sortable: true },
        ),
        createStringColumn<AppealListItem, string>(
            'atype',
            'Appeal Type',
            (item) => item.atype_display,
            { sortable: true },
        ),
        createAppealCodeColumn<AppealListItem, string>(
            'code',
            'Code',
            (item) => item.code,
        ),
        createEventColumn<AppealListItem, string>(
            'operation',
            'Operation',
            (item) => item.name,
            (item) => ({
                href: isDefined(item.event)
                    ? `${goUrl}/emergencies/${item.event}/details`
                    : undefined,
                external: true,
                disabled: isNotDefined(item.event),
                withUnderline: isDefined(item.event),
            }),
        ),
        createDisasterTypeColumn<AppealListItem, string>(
            'dtype',
            'Disater Type',
            (item) => item.dtype?.name,
            { sortable: true },
        ),
        createBudgetColumn<AppealListItem, string>(
            'amount_requested',
            'Amount Requested',
            (item) => item.amount_requested,
            { sortable: true },
        ),
        createProgressColumn<AppealListItem, string>(
            'amount_funded',
            'Amount funded',
            // FIXME: use progress function
            (item) => (
                getPercentage(
                    item.amount_funded,
                    item.amount_requested,
                )
            ),
            { sortable: true },
        ),
    ].filter(isDefined);

    const handleClearFiltersButtonClick = (() => {
        setFilter({});
    });
    return (
        <>
            <Container
                overlayPending
                heading={!presentationMode && heading}
                withHeaderBorder={!presentationMode}
                headerActions={!presentationMode && (
                    <Link
                        to="emergencyAlert"
                        withLinkIcon
                        withUnderline
                        spacing="4xs"
                    >
                        View all Emergencies
                    </Link>
                )}
                filters={(
                    <>
                        <DateInput
                            name="startDateAfter"
                            label="Start Date"
                            onChange={setFilterField}
                            value={rawFilter.startDateAfter}
                        />
                        <DateInput
                            name="startDateBefore"
                            label="End Date"
                            onChange={setFilterField}
                            value={rawFilter.startDateBefore}
                        />
                        <SelectInput
                            placeholder="All Appeal Types"
                            label="Appeal"
                            name="appeal"
                            value={rawFilter.appeal}
                            onChange={setFilterField}
                            keySelector={appealTypeKeySelector}
                            labelSelector={appealTypeLabelSelector}
                            options={globalEnums?.api_appeal_type}
                        />
                        <SelectInput
                            placeholder="All Disaster Types"
                            label="Disaster Type"
                            name="disasterType"
                            value={rawFilter.disasterType}
                            onChange={setFilterField}
                            keySelector={disasterTypeKeySelector}
                            labelSelector={disasterTypeLabelSelector}
                            options={disasterTypeOptions}
                        />
                        <Button
                            name={undefined}
                            onClick={handleClearFiltersButtonClick}
                            disabled={!filtered}
                        >
                            Clear
                        </Button>
                    </>
                )}
                footerActions={(
                    <Pager
                        activePage={page}
                        itemsCount={appealsResponse?.count ?? 0}
                        maxItemsPerPage={limit}
                        onActivePageChange={setPage}
                    />
                )}
            >
                <GlobalMap
                    restrictedCountryIso3={countryData?.iso3 ?? undefined}
                >
                    <GoMapContainer
                        title="Ethiopia Active Operation"
                        withPresentationMode
                        onPresentationModeChange={setPresentationMode}
                        footer={(
                            <>
                                <RadioInput
                                    label="Scale points by"
                                    name={undefined}
                                    options={scaleOptions}
                                    keySelector={optionKeySelector}
                                    labelSelector={optionLabelSelector}
                                    value={scaleBy}
                                    onChange={setScaleBy}
                                />
                                <ListView
                                    withWrap
                                    withSpacingOpticalCorrection
                                    spacing="sm"
                                >
                                    {legendOptions.map((legendItem) => (
                                        <LegendItem
                                            key={legendItem.value}
                                            color={legendItem.color}
                                            label={legendItem.label}
                                        />
                                    ))}
                                </ListView>
                            </>
                        )}
                    />
                    <MapSource
                        sourceKey="alert-points"
                        sourceOptions={sourceOptions}
                        geoJson={alertPointFeatureCollection}
                    >
                        <MapLayer
                            layerKey="alert-point-halo"
                            layerOptions={alertPointHaloLayerOptions}
                        />
                        <MapLayer
                            layerKey="alert-point-circle"
                            layerOptions={alertPointLayerOptions}
                        />
                        <MapLayer
                            layerKey="alert-point-hit-area"
                            layerOptions={alertPointHitAreaLayerOptions}
                            onClick={handleAlertClick}
                        />
                    </MapSource>
                    <MapSource
                        sourceKey="points"
                        sourceOptions={sourceOptions}
                        geoJson={countryCentroidGeoJson()}
                    >
                        <MapLayer
                            layerKey="point-circle"
                            layerOptions={basePointLayerOptions}
                            onClick={handleOperationPointClick}
                        />
                        <MapLayer
                            key={scaleBy}
                            layerKey="point-outer-circle"
                            layerOptions={
                                scaleBy === 'peopleTargeted'
                                    ? outerCircleLayerOptionsForPeopleTargeted
                                    : outerCircleLayerOptionsForFinancialRequirements
                            }
                            onClick={handleOperationPointClick}
                        />
                    </MapSource>
                    {clickedAlert && (
                        <MapPopup
                            onCloseButtonClick={handleAlertPopupClose}
                            coordinates={clickedAlert.lngLat}
                            heading={clickedAlert.properties.title}
                            withPadding
                        >
                            <ListView
                                layout="block"
                                spacing="sm"
                                withSpacingOpticalCorrection
                            >
                                <TextOutput
                                    label="Disaster type"
                                    value={clickedAlert.properties.hazard}
                                    valueType="text"
                                    textSize="sm"
                                    strongValue
                                />
                                <TextOutput
                                    label="Onset date"
                                    value={clickedAlert.properties.onsetDate || undefined}
                                    valueType="date"
                                    format="MMM dd, yyyy"
                                    textSize="sm"
                                    strongValue
                                />
                                <TextOutput
                                    label="Emergency code"
                                    value={clickedAlert.properties.emergencyCode}
                                    valueType="text"
                                    textSize="sm"
                                    strongValue
                                />
                                <TextOutput
                                    label="Region"
                                    value={clickedAlert.properties.region}
                                    valueType="text"
                                    textSize="sm"
                                    strongValue
                                />
                                <TextOutput
                                    label="Affected population"
                                    value={clickedAlert.properties.peopleAffected}
                                    valueType="number"
                                    textSize="sm"
                                    strongValue
                                />
                                <Button
                                    name={clickedAlert.properties.id}
                                    onClick={handleViewDetailsClick}
                                    styleVariant="outline"
                                    colorVariant="primary"
                                    spacing="xs"
                                >
                                    View details
                                </Button>
                            </ListView>
                        </MapPopup>
                    )}
                    {clickedPoint?.lngLat && (
                        <MapPopup
                            onCloseButtonClick={handlePointClose}
                            coordinates={clickedPoint.lngLat}
                            heading={clickedPoint.name}
                            withPadding
                            empty={isNotDefined(popupDetails) || popupDetails.length === 0}
                            emptyMessage="Details not available"
                        >
                            <ListView
                                layout="block"
                                spacing="sm"
                                withSpacingOpticalCorrection
                            >
                                {popupDetails?.map(
                                    (appeal) => (
                                        <Container
                                            key={appeal.id}
                                            heading={appeal.name}
                                            headingLevel={6}
                                            spacing="xs"
                                        >
                                            <ListView
                                                layout="block"
                                                spacing="2xs"
                                                withSpacingOpticalCorrection
                                            >
                                                <TextOutput
                                                    value={appeal.num_beneficiaries}
                                                    description="People Targeted"
                                                    valueType="number"
                                                    textSize="sm"
                                                />
                                                <TextOutput
                                                    value={appeal.amount_requested}
                                                    description="Amount Requested (CHF)"
                                                    valueType="number"
                                                    textSize="sm"
                                                />
                                                <TextOutput
                                                    value={appeal.amount_funded}
                                                    description="Amount Funded (CHF)"
                                                    valueType="number"
                                                    textSize="sm"
                                                />
                                            </ListView>
                                        </Container>
                                    ),
                                )}
                            </ListView>
                        </MapPopup>
                    )}
                    {isDefined(countryBounds) && (
                        <MapBounds
                            duration={DURATION_MAP_ZOOM}
                            bounds={countryBounds}
                            padding={MAP_PADDING}
                        />
                    )}
                </GlobalMap>
                <SortContext.Provider value={sortState}>
                    <Table
                        pending={appealsPending}
                        filtered={isFiltered}
                        columns={columns}
                        keySelector={appealKeySelector}
                        data={appealsResponse?.results}
                        errored={isDefined(appealsResponseError)}
                    />
                </SortContext.Provider>
            </Container>
            {isDefined(activeAlertId) && (
                <EmergencyDetailModal
                    id={activeAlertId}
                    onClose={handleDetailModalClose}
                />
            )}
        </>
    );
}

export default ActiveOperation;
