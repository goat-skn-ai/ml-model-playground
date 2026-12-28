from sklearn.tree import DecisionTreeRegressor


def fit_model(rows):
    model = DecisionTreeRegressor(random_state=42, **settings)
    return model.fit(X.iloc[rows].to_numpy(), y[rows])


def predict_values(fitted, inputs):
    return fitted.predict(inputs), None


def predict(fitted, rows):
    return predict_values(fitted, X.iloc[rows].to_numpy())


def learned(model, rows):
    tree = model.tree_
    nodes = list(zip(tree.children_left.tolist(), tree.children_right.tolist(),
                     tree.feature.tolist(), tree.threshold.tolist(),
                     tree.n_node_samples.tolist(), tree.value[:, 0, 0].tolist()))
    info = dict(depth=int(model.get_depth()), leaves=int(model.get_n_leaves()),
                rows=len(rows), features=list(X.columns), nodes=nodes,
                importance=model.feature_importances_.tolist())
    print('깊이', info['depth'], '잎', info['leaves'], '중요도', info['importance'])
    # chart
    if dataset == 'penguins':
        add_line(info, model, rows)
    # end chart
    return info
