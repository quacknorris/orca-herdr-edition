import { useAppStore } from '@/store'
import type { Repo } from '../../../../../shared/repository/repo-types'
import type { HostedReviewInfo } from '../../../../../shared/source-control/hosted-review/hosted-review-contracts'
import type { Worktree } from '../../../../../shared/worktree/types'
import { getWorktreeReviewCacheKeys } from '../workspace-card/review/worktree-card-pr-derivation'

export type HerdrBranchReviewSeed = {
  worktree: Worktree
  number: number
  state: HostedReviewInfo['state']
}

/** Seeds branch-lookup reviews the card's status lane draws (fixture and tests only). */
export function seedHerdrBranchReviews(
  repo: Repo,
  reviews: readonly HerdrBranchReviewSeed[],
  now: number
): void {
  const settings = useAppStore.getState().settings
  const cache: Record<
    string,
    { data: HostedReviewInfo; fetchedAt: number; linkedReviewHintKey: string }
  > = {}
  for (const { worktree, number, state } of reviews) {
    const { hostedReviewCacheKey } = getWorktreeReviewCacheKeys(worktree, repo, settings)
    cache[hostedReviewCacheKey] = {
      fetchedAt: now,
      linkedReviewHintKey: '',
      data: {
        provider: 'github',
        number,
        title: worktree.displayName,
        url: `https://github.com/example/sample/pull/${number}`,
        state,
        status: 'success',
        updatedAt: new Date(now).toISOString(),
        mergeable: 'MERGEABLE',
        // A merged branch PR only shows while its head is the worktree's current commit.
        headSha: worktree.head
      }
    }
  }
  useAppStore.setState((state) => ({
    hostedReviewCache: { ...state.hostedReviewCache, ...cache }
  }))
}
