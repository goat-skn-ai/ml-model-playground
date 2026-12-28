def fit_model(rows):
    # 매번 새 전처리기를 만들어 학습 행에서만 기준을 구한다.
    processor = make_processor()
    inputs = X.iloc[rows]
    values = processor.fit_transform(inputs) if processor else inputs
    model = DecisionTreeClassifier(random_state=42, **settings)
    model.fit(values, y[rows])
    return processor, model


def predict(fitted, rows):
    processor, model = fitted
    inputs = X.iloc[rows]
    values = processor.transform(inputs) if processor else inputs
    if binary:
        probability = model.predict_proba(values)[:, 1]
        return (probability > threshold).astype(int), probability
    return model.predict(values), None


def learned(fitted, rows):
    processor, model = fitted
    names = processor.get_feature_names_out() if processor else X.columns
    tree = model.tree_
    # 왼쪽, 오른쪽, 특성 번호, 분할값, 학습 행 수, 예측 종류
    classes = tree.value[:, 0, :].argmax(axis=1)
    if binary:
        classes = (tree.value[:, 0, 1] > threshold).astype(int)
    nodes = list(zip(tree.children_left.tolist(), tree.children_right.tolist(),
                     tree.feature.tolist(), tree.threshold.tolist(),
                     tree.n_node_samples.tolist(), classes.tolist()))
    info = dict(depth=int(model.get_depth()), leaves=int(model.get_n_leaves()),
                rows=len(rows), features=list(names), nodes=nodes,
                importance=model.feature_importances_.tolist())
    # chart
    if dataset == 'moons':
        info['points'] = np.column_stack((X.iloc[rows], y[rows])).tolist()
    # end chart
    return info
