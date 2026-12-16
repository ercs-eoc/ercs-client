import {
    useCallback,
    useLayoutEffect,
    useRef,
    useState,
} from 'react';
import {
    Button,
    Container,
    ListView,
    Pager,
} from '@ifrc-go/ui';
import {
    _cs,
    isTruthyString,
} from '@togglecorp/fujs';
import { gql } from 'urql';

import CopyLinkButton from '#components/CopyLinkButton';
import Link from '#components/Link';
import {
    type LinkTypeEnum,
    usePublicLinksQuery,
} from '#generated/types/graphql';
import useFilterState from '#hooks/useFilterState';

import styles from './styles.module.css';

// eslint-disable-next-line @typescript-eslint/no-unused-vars
const PUBLIC_LINKS_QUERY = gql`
    query PublicLinks(
        $pagination: OffsetPaginationInput,
        $filters: LinkFilter
    ) {
        publicLinks(
            filters: $filters
            pagination: $pagination
        ) {
            totalCount
            results {
                description
                id
                title
                url
                linkTypeDisplay
                linkType
            }
        }
    }
`;

interface LinkDescriptionProps {
    description: string;
}

function LinkDescription({ description }: LinkDescriptionProps) {
    const textRef = useRef<HTMLDivElement>(null);
    const [expanded, setExpanded] = useState(false);
    const [overflowing, setOverflowing] = useState(false);

    useLayoutEffect(() => {
        const element = textRef.current;
        if (!element) {
            return undefined;
        }
        const observer = new ResizeObserver(() => {
            setOverflowing(element.scrollHeight > element.clientHeight);
        });
        observer.observe(element);
        return () => observer.disconnect();
    }, [description]);

    const handleToggle = useCallback(() => {
        setExpanded((prev) => !prev);
    }, []);

    return (
        <ListView
            layout="block"
            spacing="none"
        >
            <div
                ref={textRef}
                className={_cs(!expanded && styles.clampedDescription)}
            >
                {description}
            </div>
            {(overflowing || expanded) && (
                <Button
                    name="toggleDescription"
                    styleVariant="action"
                    colorVariant="text"
                    textSize="sm"
                    onClick={handleToggle}
                    className={styles.seeMoreButton}
                >
                    {expanded ? 'See less' : 'See more'}
                </Button>
            )}
        </ListView>
    );
}

interface LinkListProps {
    linkType: LinkTypeEnum;
}

function AdditionalLinkList({ linkType }: LinkListProps) {
    const {
        limit,
        page,
        setPage,
        offset,
    } = useFilterState({
        filter: {},
        pageSize: 10,
    });

    const [{ data, fetching }] = usePublicLinksQuery({
        variables: {
            filters: {
                linkType,
            },
            pagination: {
                limit,
                offset,
            },
        },
    });

    const links = data?.publicLinks?.results ?? [];

    return (
        <Container
            pending={fetching}
            footerActions={(
                <Pager
                    activePage={page}
                    itemsCount={data?.publicLinks?.totalCount ?? 0}
                    maxItemsPerPage={limit}
                    onActivePageChange={setPage}
                />
            )}
            empty={links.length === 0}
            emptyMessage={`No ${linkType.toLowerCase()} links found.`}
        >
            <ListView
                layout="block"
                spacing="lg"
            >
                {links.map((link) => (
                    <Container
                        key={link.id}
                        withPadding
                        withBackground
                        className={styles.linkRow}
                        headingLevel={4}
                        heading={link.title}
                        headerDescription={isTruthyString(link.description) && (
                            <LinkDescription description={link.description} />
                        )}
                        headerActions={(
                            <CopyLinkButton
                                url={link.url}
                                className={styles.copyButton}
                            />
                        )}
                    >
                        <Link
                            href={link.url}
                            external
                            styleVariant="action"
                            colorVariant="primary"
                            withEllipsizedContent
                            withLinkIcon
                            className={styles.url}
                            title={link.url}
                        >
                            <span className={styles.urlText}>
                                {link.url}
                            </span>
                        </Link>
                    </Container>
                ))}
            </ListView>
        </Container>
    );
}

export default AdditionalLinkList;
