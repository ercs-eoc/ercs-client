import { useState } from 'react';
import {
    Container,
    InlineLayout,
    ListView,
} from '@ifrc-go/ui';
import { gql } from 'urql';

import InfoCard from '#components/InfoCard';
import PowerBIEmbed from '#components/PowerBiEmbed';
import RegionSelectInput from '#components/RegionSelectInput';
import {
    type DashboardPage,
    useExternalDashboardsQuery,
} from '#generated/types/graphql';
import useUserRegionId from '#hooks/useUserRegionId';

// eslint-disable-next-line @typescript-eslint/no-unused-vars
const EXTERNAL_DASHBOARDS_QUERY = gql`
    query ExternalDashboards(
        $pagination: OffsetPaginationInput,
        $filters: ExternalDashboardFilter
    ) {
        externalDashboards(
            filters: $filters
            pagination: $pagination
        ) {
            results {
                title
                updatedAt
                order
                id
                isActive
                createdAt
                description
                page
                regionId
                showOnHome
                pageDisplay
                url
                capacityAndResourceId
            }
            pageInfo {
                limit
                offset
            }
            totalCount
        }
    }
`;

// NOTE: There is limit of 20 dashboards for now, as we don't have more than that.
// We can add pagination if needed in the future
const PAGINATION = { limit: 20, offset: 0 };

interface Props {
    page: DashboardPage;
    icon: React.ReactNode;
    title: string;
    description: string;
}

function ExternalDashboardList(props: Props) {
    const {
        page,
        icon,
        title,
        description,
    } = props;

    const [selectedRegionId, setRegionId] = useState<string | undefined>(undefined);
    const userRegionId = useUserRegionId();
    const regionId = userRegionId ?? selectedRegionId;

    const [{ data, fetching }] = useExternalDashboardsQuery({
        variables: {
            filters: {
                page,
                isActive: true,
                regions: regionId ? [regionId] : null,
            },
            pagination: PAGINATION,
        },
    });

    const results = data?.externalDashboards.results;

    return (
        <ListView
            layout="block"
        >
            <InlineLayout
                after={(
                    <RegionSelectInput
                        name="region"
                        value={regionId}
                        onChange={setRegionId}
                    />
                )}
            />
            <InfoCard
                icon={icon}
                title={title}
                description={description}
            />
            <Container
                pending={fetching}
                empty={!results?.length}
            >
                <ListView
                    layout="block"
                    spacing="2xl"
                >
                    {results?.map((dashboard) => (
                        <Container
                            key={dashboard.id}
                            heading={dashboard.title}
                            headingLevel={4}
                            headerDescription={dashboard.description}
                            withHeaderBorder
                        >
                            <PowerBIEmbed
                                embedUrl={dashboard.url}
                            />
                        </Container>
                    ))}
                </ListView>
            </Container>
        </ListView>
    );
}

export default ExternalDashboardList;
