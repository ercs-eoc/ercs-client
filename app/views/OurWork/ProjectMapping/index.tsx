import { MapIcon } from '@ifrc-go/icons';

import ExternalDashboardList from '#components/ExternalDashboardList';
import { DashboardPage } from '#generated/types/graphql';

function ProjectMapping() {
    return (
        <ExternalDashboardList
            page={DashboardPage.ProjectMapping}
            icon={<MapIcon />}
            title="Project Mapping Dashboard"
            description="Mapping of ongoing projects and activities across regions"
        />
    );
}

export default ProjectMapping;
