import { SearchLineIcon } from '@ifrc-go/icons';
import {
    Button,
    Container,
    Description,
    ListView,
    Pager,
    SelectInput,
    TextInput,
} from '@ifrc-go/ui';
import { isTruthyString } from '@togglecorp/fujs';
import { gql } from 'urql';

import Link from '#components/Link';
import Page from '#components/Page';
import RegionSelectInput from '#components/RegionSelectInput';
import {
    ReportVisibility,
    usePmerOptionsQuery,
    usePmerReportsQuery,
} from '#generated/types/graphql';
import useAuth from '#hooks/useAuth';
import useFilterState from '#hooks/useFilterState';
import useUserRegionId from '#hooks/useUserRegionId';
import {
    idSelector,
    nameSelector,
} from '#utils/utils';

import PmerCard, { type PmerReport } from '../../components/PmerCard';

import styles from './styles.module.css';

// eslint-disable-next-line @typescript-eslint/no-unused-vars
const PMER_ENUMS_QUERY = gql`
    query PmerOptions {
        pmerCategories(pagination: { limit: 100 }) {
            results {
                id
                name
            }
        }
        pmerDocumentTypes(pagination: { limit: 100 }) {
            results {
                id
                name
            }
        }
    }
`;

// eslint-disable-next-line @typescript-eslint/no-unused-vars
const PMER_REPORTS_QUERY = gql`
    query PmerReports(
        $pagination: OffsetPaginationInput,
        $filters: PmerReportFilter
    ) {
        pmerReports(
            filters: $filters
            pagination: $pagination
        ) {
            totalCount
            results {
                id
                title
                description
                category {
                    id
                    name
                }
                reportType {
                    id
                    name
                }
                department
                project
                visibility
                createdAt
                region {
                    id
                    name
                }
                file {
                    name
                    size
                    url
                }
            }
        }
    }
`;

function Pmer() {
    const { isAuthenticated, isAuthLoading } = useAuth();

    const [{ data: optionsData }] = usePmerOptionsQuery();

    const userRegionId = useUserRegionId();
    const {
        limit,
        page,
        rawFilter,
        setFilterField,
        setPage,
        filtered,
        rawFiltered,
        resetFilter,
        offset,
    } = useFilterState<{
        categoryId?: string,
        reportTypeId?: string,
        regionId?: string,
        searchText?: string,
    }>({
        filter: {},
        pageSize: 6,
    });

    const [{ data: pmerData, fetching }] = usePmerReportsQuery({
        variables: {
            filters: {
                categoryId: rawFilter.categoryId,
                reportTypeId: rawFilter.reportTypeId,
                search: isTruthyString(rawFilter.searchText)
                    ? rawFilter.searchText : undefined,
                regionId: userRegionId ?? rawFilter.regionId,
                visibility: isAuthenticated ? undefined : ReportVisibility.Public,
            },
            pagination: {
                limit,
                offset,
            },
        },
        pause: isAuthLoading,
    });

    const categoryOptions = optionsData?.pmerCategories.results;
    const reportTypeOptions = optionsData?.pmerDocumentTypes.results;
    const pmerReports: PmerReport[] = pmerData?.pmerReports?.results ?? [];
    const totalCount = pmerData?.pmerReports?.totalCount ?? 0;

    return (
        <Page
            title="PMER Reports"
            heading="PMER Reports"
            description="Planning, monitoring, evaluation and reporting across ERCS programmes."
        >
            <Container
                withLargeBreakpointInHeader
                pending={fetching || isAuthLoading}
                filters={(
                    <>
                        <TextInput
                            className={styles.searchInput}
                            name="searchText"
                            placeholder="Search by title, department or project"
                            value={rawFilter.searchText}
                            onChange={setFilterField}
                            icons={<SearchLineIcon />}
                        />
                        <RegionSelectInput
                            name="regionId"
                            placeholder="Region"
                            value={rawFilter.regionId}
                            onChange={setFilterField}
                        />
                        <SelectInput
                            placeholder="Report Category"
                            name="categoryId"
                            value={rawFilter.categoryId}
                            onChange={setFilterField}
                            keySelector={idSelector}
                            labelSelector={nameSelector}
                            options={categoryOptions}
                        />
                        <SelectInput
                            placeholder="Report Type"
                            name="reportTypeId"
                            value={rawFilter.reportTypeId}
                            onChange={setFilterField}
                            keySelector={idSelector}
                            labelSelector={nameSelector}
                            options={reportTypeOptions}
                        />
                        <Button
                            name={undefined}
                            onClick={resetFilter}
                            disabled={!rawFiltered}
                            styleVariant="outline"
                            colorVariant="primary"
                        >
                            Clear filters
                        </Button>
                    </>
                )}
                footerActions={(
                    <Pager
                        activePage={page}
                        itemsCount={totalCount}
                        maxItemsPerPage={limit}
                        onActivePageChange={setPage}
                    />
                )}
                empty={pmerReports.length === 0}
                filtered={filtered}
                emptyMessage="No PMER reports yet"
                filteredEmptyMessage="No PMER reports match these filters"
            >
                <ListView
                    layout="block"
                    spacing="sm"
                >
                    <Description
                        withLightText
                    >
                        Showing all
                        {' '}
                        <strong>{totalCount}</strong>
                        {' '}
                        PMER Reports
                    </Description>
                    <ListView
                        layout="block"
                        spacing="sm"
                        className={styles.reportList}
                    >
                        {pmerReports.map((report) => (
                            <div
                                key={report.id}
                                className={styles.reportListItem}
                            >
                                <Link
                                    to="pmerDetail"
                                    withFullWidth
                                    attrs={{ id: report.id }}
                                >
                                    <PmerCard
                                        report={report}
                                    />
                                </Link>
                            </div>
                        ))}
                    </ListView>
                </ListView>
            </Container>
        </Page>
    );
}

export default Pmer;
