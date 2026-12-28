def compare_models(parts):
    comparisons = []
    for i, name in enumerate(members):
        train_scores, scores = [], []
        a = b = 0
        for train, check, individual_train, individual_check, prediction in parts:
            train_scores.append(np.mean(individual_train[i] == y[train]))
            correct = individual_check[i] == y[check]
            scores.append(np.mean(correct))
            combined = prediction == y[check]
            a += int((combined & ~correct).sum())
            b += int((correct & ~combined).sum())
        # 교차검증도 모든 검증 행에서 한쪽만 맞힌 수를 합산한다.
        small = abs(a - b) <= 2 * np.sqrt(a + b)
        comparisons.append(dict(name=name, train=float(np.mean(train_scores)), score=float(np.mean(scores)),
                                small=bool(small), ensembleOnly=a, individualOnly=b))
        print(name, '학습 정확도', np.mean(train_scores), '평가 정확도', np.mean(scores))
    return comparisons
