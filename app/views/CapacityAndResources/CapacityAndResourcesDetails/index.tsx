import { useState } from 'react';
import { useParams } from 'react-router';
import {
    Container,
    ListView,
} from '@ifrc-go/ui';
import { isDefined } from '@togglecorp/fujs';
import { gql } from 'urql';

import Page from '#components/Page';
import PowerBIEmbed from '#components/PowerBiEmbed';
import RegionSelectInput from '#components/RegionSelectInput';
import {
    useCapacityAndResourceDashboardsQuery,
    useCapacityAndResourceDetailQuery,
} from '#generated/types/graphql';
import useUserRegionId from '#hooks/useUserRegionId';

// eslint-disable-next-line @typescript-eslint/no-unused-vars
const CAPACITY_AND_RESOURCE_DETAIL_QUERY = gql`
    query CapacityAndResourceDetail($id: ID!) {
        capacityAndResource(id: $id) {
            id
            title
            description
            isActive
        }
    }
`;

// eslint-disable-next-line @typescript-eslint/no-unused-vars
const CAPACITY_AND_RESOURCE_DASHBOARDS_QUERY = gql`
    query CapacityAndResourceDashboards(
        $pagination: OffsetPaginationInput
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
            }
            totalCount
        }
    }
`;

export default function CapacityAndResourcesDetails() {
    const { id: capacityAndResourceId } = useParams<{ id: string }>();
    const [selectedRegionId, setRegionId] = useState<string | undefined>(undefined);
    const userRegionId = useUserRegionId();
    const regionId = userRegionId ?? selectedRegionId;

    const [{
        data: resourceResponse,
        fetching: resourcePending,
    }] = useCapacityAndResourceDetailQuery({
        variables: { id: capacityAndResourceId ?? '' },
        pause: !capacityAndResourceId,
    });

    const resourceData = resourceResponse?.capacityAndResource;

    // NOTE: The server also returns inactive resources when queried by id,
    // so dashboards are only fetched once the resource is known to be active
    const [{
        data: dashboardsResponse,
        fetching: dashboardsPending,
    }] = useCapacityAndResourceDashboardsQuery({
        variables: {
            filters: {
                regions: isDefined(regionId) ? [regionId] : null,
                capacityAndResources: isDefined(capacityAndResourceId)
                    ? [capacityAndResourceId] : null,
                isActive: true,
            },
        },
        pause: !resourceData?.isActive,
    });

    const dashboards = dashboardsResponse?.externalDashboards.results;

    if (resourceData?.isActive === false) {
        return (
            <Page
                title="Capacity and Resources"
                heading="Capacity and Resources"
            >
                <Container
                    empty
                    emptyMessage="This resource is no longer available."
                >
                    {null}
                </Container>
            </Page>
        );
    }

    return (
        <Page
            title={resourceData?.title}
            heading={resourceData?.title}
            description={resourceData?.description}
            actions={(
                <RegionSelectInput
                    name="region"
                    value={regionId}
                    onChange={setRegionId}
                />
            )}
        >
            <Container
                pending={resourcePending || dashboardsPending}
                empty={dashboards?.length === 0}
                emptyMessage={isDefined(regionId)
                    ? 'No dashboards found for the selected capacity and resource in the selected region.'
                    : 'No dashboards found for the selected capacity and resource.'}
            >
                <ListView
                    layout="block"
                >
                    {dashboards?.map((dashboard) => (
                        <PowerBIEmbed
                            key={dashboard.id}
                            embedUrl={dashboard.url ?? ''}
                        />
                    ))}
                </ListView>
            </Container>
        </Page>
    );
}
