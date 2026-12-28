# 네 방법 모두 같은 테스트 행을 남겨 둔다.
labels = np.unique(y)
binary = len(labels) == 2
pool, test = train_test_split(np.arange(len(y)), test_size=0.2,
                              random_state=42, stratify=y)


def score(actual, prediction, probability):
    scores = dict(accuracy=accuracy_score(actual, prediction))
    if binary:
        scores.update(precision=precision_score(actual, prediction, pos_label=positive, zero_division=0),
                      recall=recall_score(actual, prediction, pos_label=positive, zero_division=0),
                      f1=f1_score(actual, prediction, pos_label=positive, zero_division=0),
                      auc=roc_auc_score(actual == positive, probability) if len(np.unique(actual)) > 1 else None)
    else:
        scores['f1'] = f1_score(actual, prediction, average='macro',
                                labels=labels, zero_division=0)
    return scores


def average(values, operation=np.mean):
    return {key: float(operation([s[key] for s in values if s[key] is not None])) for key in values[0]}


def evaluate(splits, refit=False):
    train_scores, scores, dummy_scores, class_scores, folds = [], [], [], [], []
    actual, predicted, probabilities = [], [], []
    for train, check in splits:
        fitted = fit_model(train)
        train_scores.append(score(y[train], *predict(fitted, train)))
        pred, prob = predict(fitted, check)
        truth = y[check]
        scores.append(score(truth, pred, prob))
        dummy = DummyClassifier(strategy='most_frequent').fit(X.iloc[train], y[train])
        dummy_prob = dummy.predict_proba(X.iloc[check])[:, positive] if binary else None
        dummy_scores.append(score(truth, dummy.predict(X.iloc[check]), dummy_prob))
        class_scores.append(precision_recall_fscore_support(
            truth, pred, labels=labels, average=None, zero_division=0)[:3])
        actual.extend(truth)
        predicted.extend(pred)
        if binary:
            probabilities.extend(prob)
        folds.append(dict(score=scores[-1], train=len(train),
                          counts=np.bincount(truth, minlength=len(labels)).tolist()))

    # 교차검증에서는 점수를 겹별로 평균 내고, 그림에 쓸 트리는 따로 학습한다.
    if refit:
        train = pool
        fitted = fit_model(pool)
    matrix = confusion_matrix(actual, predicted, labels=[1 - positive, positive] if binary else labels)
    curve = []
    if binary:
        fpr, tpr, _ = roc_curve(actual, probabilities, pos_label=positive)
        curve = np.column_stack((fpr, tpr)).tolist()
    result = dict(train=average(train_scores), score=average(scores),
                  dummy=average(dummy_scores), sd=average(scores, np.std),
                  byClass=np.mean(class_scores, axis=0).T.tolist(),
                  folds=folds, matrix=matrix.tolist(), roc=curve,
                  tree=learned(fitted, train), version=sklearn.__version__)
    for key in ('train', 'score', 'dummy'):
        print(key, {k: round(v, 4) for k, v in result[key].items()})
    if refit:
        print('겹별 정확도', [round(f['score']['accuracy'], 4) for f in folds])
        print('표준편차', round(result['sd']['accuracy'], 4))
    print('혼동 행렬', matrix, sep='\n')
    print('종류별 정밀도, 재현율, F1', np.round(result['byClass'], 4))
    tree = result['tree']
    if 'depth' in tree:
        print('깊이', tree['depth'], '잎', tree['leaves'])
        print('중요도', dict(zip(tree['features'], tree['importance'])))
    return result
