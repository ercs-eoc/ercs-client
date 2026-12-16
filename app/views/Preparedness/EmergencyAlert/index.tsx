import { AlertLineIcon } from '@ifrc-go/icons';

import ExternalDashboardList from '#components/ExternalDashboardList';
import { DashboardPage } from '#generated/types/graphql';

function EmergencyAlert() {
    return (
        <ExternalDashboardList
            page={DashboardPage.EmergencyAlerts}
            icon={<AlertLineIcon />}
            title="Emergency Alerts Dashboard"
            description="Real-time emergency alerts and early warning system monitoring across regions"
        />
    );
}

export default EmergencyAlert;
