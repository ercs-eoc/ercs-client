import { useState } from 'react';
import { MapIcon } from '@ifrc-go/icons';
import {
    Container,
    InlineLayout,
    ListView,
} from '@ifrc-go/ui';

import InfoCard from '#components/InfoCard';
import PowerBIEmbed from '#components/PowerBiEmbed';
import RegionSelectInput from '#components/RegionSelectInput';
import {
    DashboardPage,
    useExternalDashboardsQuery,
} from '#generated/types/graphql';
import useUserRegionId from '#hooks/useUserRegionId';

function ProjectMapping() {
    const [selectedRegionId, setRegionId] = useState<string | undefined>(undefined);
    const userRegionId = useUserRegionId();
    const regionId = userRegionId ?? selectedRegionId;

    const [{ data: projectMappingData, fetching }] = useExternalDashboardsQuery({
        variables: {
            filters: {
                page: DashboardPage.ProjectMapping,
                isActive: true,
                regions: regionId ? [regionId] : null,
            },
            pagination: { limit: 20, offset: 0 },
        },
    });

    return (
        <ListView
            layout="block"
        >
            <InlineLayout after={(
                <RegionSelectInput
                    name="region"
                    value={regionId}
                    onChange={setRegionId}
                />
            )}
            />
            <InfoCard
                icon={<MapIcon />}
                title="Project Mapping Dashboard"
                description="Real-time emergency alerts and early warning system monitoring across regions"
            />
            <Container
                pending={fetching}
                empty={!projectMappingData?.externalDashboards.results.length}
            >
                <ListView
                    layout="block"
                    spacing="2xl"
                >
                    {projectMappingData?.externalDashboards.results.map((dashboard) => (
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

export default ProjectMapping;
