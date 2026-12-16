import {
    useCallback,
    useMemo,
} from 'react';
import { useParams } from 'react-router';
import { SearchLineIcon } from '@ifrc-go/icons';
import {
    Button,
    Container,
    ListView,
    Pager,
    SelectInput,
    Table,
    TextInput,
} from '@ifrc-go/ui';
import { SortContext } from '@ifrc-go/ui/contexts';
import {
    createElementColumn,
    createStringColumn,
} from '@ifrc-go/ui/utils';
import {
    decodeDate,
    formatDateToString,
    isDefined,
    isTruthyString,
    listToMap,
    unique,
} from '@togglecorp/fujs';
import { gql } from 'urql';

import ExportButton from '#components/ExportButton';
import Link from '#components/Link';
import Page from '#components/Page';
import RegionSelectInput from '#components/RegionSelectInput';
import {
    AdminAreaLevel,
    Ordering,
    type TeamMemberOrder,
    type TeamMemberSex,
    type TeamMemberSexOptionsQuery,
    type TeamMembersExportQuery,
    type TeamMembersExportQueryVariables,
    type TeamMembersQuery,
    useAdminAreasQuery,
    useTeamMemberPositionsQuery,
    useTeamMemberSexOptionsQuery,
    useTeamMembersQuery,
} from '#generated/types/graphql';
import useFilterState from '#hooks/useFilterState';
import useGraphQLToCSV from '#hooks/useGraphqlToCsv';
import useUserRegionId from '#hooks/useUserRegionId';

import styles from './styles.module.css';

// eslint-disable-next-line @typescript-eslint/no-unused-vars
const TEAM_MEMBERS_QUERY = gql`
    query TeamMembers(
        $pagination: OffsetPaginationInput,
        $filters: TeamMemberFilter
        $ordering: [TeamMemberOrder!]
        $teamId: ID!
    ) {
        team(id: $teamId) {
            id
            name
            description
        }
        teamMembers(
            filters: $filters
            pagination: $pagination
            ordering: $ordering
        ) {
            totalCount
            results {
                woreda
                updatedAt
                training
                teamId
                sex
                region
                position
                phoneNumber
                order
                name
                id
                fieldOfStudy
                email
                createdAt
            }
        }
    }
`;

const TEAM_MEMBERS_EXPORT_QUERY = gql`
    query TeamMembersExport(
        $filters: TeamMemberFilter
        $ordering: [TeamMemberOrder!]
        $pagination: OffsetPaginationInput
    ) {
        teamMembers(
            filters: $filters
            ordering: $ordering
            pagination: $pagination
        ) {
            totalCount
            results {
                id
                name
                email
                sex
                phoneNumber
                position
                training
                fieldOfStudy
                createdAt
                updatedAt
            }
        }
    }
`;

// NOTE: Used to build the position filter options of a team
// eslint-disable-next-line @typescript-eslint/no-unused-vars
const TEAM_MEMBER_POSITIONS_QUERY = gql`
    query TeamMemberPositions($teamId: ID!) {
        teamMembers(
            filters: { teamId: $teamId }
            pagination: { limit: 1000 }
        ) {
            results {
                id
                position
            }
        }
    }
`;

// eslint-disable-next-line @typescript-eslint/no-unused-vars
const TEAM_MEMBER_SEX_OPTIONS_QUERY = gql`
    query TeamMemberSexOptions {
        enums {
            TeamMemberSex {
                key
                label
            }
        }
    }
`;

type SexOption = TeamMemberSexOptionsQuery['enums']['TeamMemberSex'][number];
const sexKeySelector = (item: SexOption) => item.key;
const sexLabelSelector = (item: SexOption) => item.label;

function idSelector<T>(item: { id: T }) {
    return item.id;
}

type PositionOption = {
    key: string;
    label: string;
};

const positionKeySelector = (item: PositionOption) => item.key;
const positionLabelSelector = (item: PositionOption) => item.label;

type MemberList = NonNullable<TeamMembersQuery['teamMembers']['results']>[number];

function NameEmailCell({
    fullName,
    email,
}: {
    fullName?: string | null;
    email?: string | null;
}) {
    return (
        <ListView layout="block" spacing="2xs">
            <span style={{ fontWeight: 500 }}>{fullName}</span>
            <Link external href={`mailto:${email}`} withUnderline>
                {email}
            </Link>
        </ListView>
    );
}

function Members() {
    const { id } = useParams<{ id: string }>();
    const {
        sortState,
        ordering,
        limit,
        page,
        setPage,
        offset,
        filter,
        setFilterField,
        rawFilter,
        rawFiltered,
        filtered,
        resetFilter,
    } = useFilterState<{
            searchText?: string,
            regionId?: string,
            position?: string,
            sex?: TeamMemberSex,
        }>({
            filter: {},
            pageSize: 15,
        });

    // NOTE: Only name is sortable; otherwise the admin-set order is used
    const memberOrdering = useMemo<TeamMemberOrder[]>(() => {
        if (ordering === 'name') {
            return [{ name: Ordering.Asc }];
        }
        if (ordering === '-name') {
            return [{ name: Ordering.Desc }];
        }
        return [];
    }, [ordering]);

    const [{ data: positionsData }] = useTeamMemberPositionsQuery({
        variables: { teamId: id ?? '' },
        pause: !id,
    });

    const positionOptions = useMemo<PositionOption[]>(
        () => unique(
            (positionsData?.teamMembers.results ?? [])
                .map((member) => member.position.trim())
                .filter(isTruthyString),
        ).sort().map((position) => ({ key: position, label: position })),
        [positionsData],
    );

    const [{ data: sexOptionsData }] = useTeamMemberSexOptionsQuery();

    const userRegionId = useUserRegionId();
    const regionId = userRegionId ?? filter.regionId;

    const memberFilters = useMemo(
        () => ({
            search: filter.searchText,
            teamId: id,
            regions: isDefined(regionId) ? [regionId] : undefined,
            position: filter.position,
            sex: filter.sex,
        }),
        [filter, id, regionId],
    );

    const [{ fetching, data }] = useTeamMembersQuery({
        variables: {
            teamId: id ?? '',
            ordering: memberOrdering,
            filters: memberFilters,
            pagination: {
                offset,
                limit,
            },
        },
        pause: !id,
    });

    const members = data?.teamMembers.results ?? [];

    // NOTE: Members only expose the region id; same query as RegionSelectInput
    const [{ data: regionsData }] = useAdminAreasQuery({
        variables: {
            filters: {
                level: AdminAreaLevel.Region,
            },
        },
    });

    const regionNameById = useMemo(
        () => listToMap(
            regionsData?.adminAreas.results ?? [],
            (region) => region.id,
            (region) => region.name,
        ),
        [regionsData],
    );

    const {
        pending: exportPending,
        progress: exportProgress,
        trigger: triggerExport,
    } = useGraphQLToCSV<TeamMembersExportQuery, TeamMembersExportQueryVariables>({
        query: TEAM_MEMBERS_EXPORT_QUERY,
        filename: `team-${data?.team.id ? data?.team.name.toLowerCase() : id}-members.csv`,
        fieldName: 'teamMembers',
        transform: (responseData) => (
            responseData.teamMembers.results ?? []
        ).map((member) => {
            const createdAt = member.createdAt ? formatDateToString(decodeDate(member.createdAt as string), 'yyyy-dd-MM') : '';
            const updatedAt = member.updatedAt ? formatDateToString(decodeDate(member.updatedAt as string), 'yyyy-dd-MM') : '';
            return {
                ID: member.id,
                Name: member.name,
                Email: member.email,
                Gender: member.sex,
                'Phone Number': member.phoneNumber,
                Position: member.position,
                Training: member.training,
                'Field of Study': member.fieldOfStudy,
                'Created At': createdAt,
                'Updated At': updatedAt,
            };
        }),
    });

    const handleExportClick = useCallback(() => {
        if (!id) return;
        triggerExport({
            filters: memberFilters,
            ordering: memberOrdering,
        });
    }, [id, triggerExport, memberFilters, memberOrdering]);

    const columns = [
        createStringColumn<MemberList, string | number>(
            'sn',
            'S.N.',
            (member) => String(offset + members.indexOf(member) + 1),
            { columnWidth: 20 },
        ),
        createElementColumn<
            MemberList,
            string | number,
            { fullName?: string | null; email?: string | null }
        >(
            'name',
            'Full Name',
            NameEmailCell,
            (_, member) => ({
                fullName: member?.name,
                email: member?.email,
            }),
            { sortable: true },
        ),
        createStringColumn<MemberList, string | number >(
            'sex',
            'Gender',
            (dept) => dept?.sex?.toString(),
        ),
        createStringColumn<MemberList, string | number>(
            'phoneNumber',
            'Number',
            (dept) => dept?.phoneNumber,
        ),
        createStringColumn<MemberList, string | number>(
            'position',
            'Position',
            (dept) => dept?.position,
        ),
        createStringColumn<MemberList, string | number>(
            'region',
            'Region',
            (dept) => (isDefined(dept?.region) ? regionNameById[dept.region] : undefined),
        ),
        createStringColumn<MemberList, string | number>(
            'training',
            'Training',
            (dept) => dept?.training,
        ),
        createStringColumn<MemberList, string | number>(
            'fieldOfStudy',
            'Field of study',
            (dept) => dept?.fieldOfStudy,
        ),
    ];

    return (
        <Page
            title="Team"
            heading={data?.team.name}
            description={(
                <i>
                    {data?.teamMembers.totalCount}
                    {' '}
                    Members
                </i>
            )}
        >

            <Container
                filters={(
                    <>
                        <TextInput
                            name="searchText"
                            placeholder="Search"
                            value={rawFilter.searchText}
                            onChange={setFilterField}
                            icons={<SearchLineIcon />}
                        />
                        <RegionSelectInput
                            placeholder="All Regions"
                            name="regionId"
                            value={rawFilter.regionId}
                            onChange={setFilterField}
                        />
                        <SelectInput
                            placeholder="All Positions"
                            name="position"
                            value={rawFilter.position}
                            onChange={setFilterField}
                            keySelector={positionKeySelector}
                            labelSelector={positionLabelSelector}
                            options={positionOptions}
                        />
                        <SelectInput
                            placeholder="All Genders"
                            name="sex"
                            value={rawFilter.sex}
                            onChange={setFilterField}
                            keySelector={sexKeySelector}
                            labelSelector={sexLabelSelector}
                            options={sexOptionsData?.enums.TeamMemberSex}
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
                                pendingExport={exportPending}
                                progress={exportProgress}
                                onClick={handleExportClick}
                                totalCount={data?.teamMembers.totalCount}
                            />
                        </div>
                    </>
                )}
                pending={fetching}
                footerActions={(
                    <Pager
                        activePage={page}
                        itemsCount={data?.teamMembers.totalCount ?? 0}
                        maxItemsPerPage={limit}
                        onActivePageChange={setPage}
                    />
                )}
            >

                <SortContext.Provider value={sortState}>
                    <Table
                        keySelector={idSelector}
                        columns={columns}
                        data={members}
                        filtered={filtered}
                        pending={fetching}
                    />
                </SortContext.Provider>
            </Container>
        </Page>
    );
}

export default Members;
