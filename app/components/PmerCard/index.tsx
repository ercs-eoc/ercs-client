import { DocumentPdfLineIcon } from '@ifrc-go/icons';
import {
    DateOutput,
    Description,
    Heading,
    InlineLayout,
    ListView,
} from '@ifrc-go/ui';
import { isTruthyString } from '@togglecorp/fujs';

import { type PmerReportsQuery } from '#generated/types/graphql';
import {
    formatFileSize,
    getFileTypeLabel,
} from '#utils/file';

import styles from './styles.module.css';

export type PmerReport = NonNullable<PmerReportsQuery['pmerReports']>['results'][number];

type PmerCardProps = {
    report: PmerReport;
}

function PmerCard({ report }: PmerCardProps) {
    const {
        title,
        description,
        reportType,
        region,
        department,
        project,
        createdAt,
        file,
    } = report;

    const meta = [
        region?.name ?? 'National',
        reportType.name,
        department,
        project,
    ].filter(isTruthyString);

    const fileMeta = [
        getFileTypeLabel(file.name),
        file.size > 0 ? formatFileSize(file.size) : undefined,
    ].filter(isTruthyString);

    return (
        <InlineLayout
            className={styles.pmerCard}
            before={(
                <ListView
                    withCenteredContents
                    className={styles.cover}
                >
                    <DocumentPdfLineIcon
                        className={styles.coverIcon}
                    />
                </ListView>
            )}
            contentAlignment="center"
            spacing="md"
        >
            <ListView
                layout="block"
                spacing="2xs"
            >
                <Heading
                    level={5}
                >
                    {title}
                </Heading>
                {isTruthyString(description) && (
                    <Description
                        withLightText
                        textSize="sm"
                        className={styles.description}
                    >
                        {description}
                    </Description>
                )}
                <Description
                    withLightText
                    textSize="sm"
                >
                    {meta.join(' · ')}
                </Description>
                <Description
                    withLightText
                    textSize="sm"
                >
                    {fileMeta.length > 0 && `${fileMeta.join(' · ')} · `}
                    Uploaded
                    {' '}
                    <DateOutput
                        value={createdAt}
                        format="dd MMM yyyy"
                    />
                </Description>
            </ListView>
        </InlineLayout>
    );
}

export default PmerCard;
