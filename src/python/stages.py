def stage_scores(fitted, rows):
    values = transform(fitted, rows)
    model = fitted[1]
    # classification
    def classify(proba):
        p = proba[:, positive]
        chosen = p > threshold if positive else p >= threshold
        return np.where(chosen, positive, 1 - positive)
    return [float(np.mean(classify(prob) == y[rows])) for prob in model.staged_predict_proba(values)]
    # end classification
    # regression
    # 분모는 모든 단계가 공유한다.
    total = np.sum((y[rows] - y[rows].mean()) ** 2)
    return [float(1 - np.sum((v - y[rows]) ** 2) / total) for v in model.staged_predict(values)]
    # end regression
